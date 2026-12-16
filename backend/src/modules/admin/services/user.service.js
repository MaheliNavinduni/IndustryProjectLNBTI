import { prisma } from '../../../core/prisma.js';
import { audit, changes } from '../../../core/audit.js';
import { randomToken } from '../../../core/crypto.js';
import { badRequest, notFound } from '../../../core/errors.js';
import { pageArgs, pageMeta } from '../../../core/http.js';
import { hashPassword, sendResetLink, sendStaffInvitation } from './auth.service.js';
import { endAllSessions } from './session.service.js';

const FIELDS = {
  id: true, name: true, email: true, phone: true, status: true, lockedUntil: true,
  lastLoginAt: true, createdAt: true, role: { select: { code: true, name: true } },
};

export async function listUsers({ type, role, status, search, ...paging }) {
  const where = {
    role: { code: type === 'customer' ? 'CUSTOMER' : role ?? { not: 'CUSTOMER' } },
    ...(status === 'LOCKED' ? { lockedUntil: { gt: new Date() } } : status ? { status } : {}),
    ...(search
      ? { OR: ['name', 'email', 'phone'].map((field) => ({ [field]: { contains: search, mode: 'insensitive' } })) }
      : {}),
  };
  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      select: { ...FIELDS, ...(type === 'customer' ? { _count: { select: { orders: true } } } : {}) },
      orderBy: { createdAt: 'desc' },
      ...pageArgs(paging),
    }),
  ]);
  return { users, meta: pageMeta(paging, total) };
}

async function findUser(id) {
  const user = await prisma.user.findUnique({ where: { id }, include: { role: true } });
  if (!user) throw notFound('Account');
  return user;
}

export async function createStaff(req, { name, email, phone, role }) {
  const roleRow = await prisma.role.findUniqueOrThrow({ where: { code: role } });
  // The person chooses their own password from the emailed link, so nobody
  // else ever knows it. Until then the account has an unusable random one.
  const passwordHash = await hashPassword(randomToken());
  const user = await prisma.user.create({
    data: { name, email, phone, passwordHash, roleId: roleRow.id }, select: FIELDS,
  });
  await audit(req, { action: 'STAFF_CREATED', entity: 'User', entityId: user.id, newValues: { name, email, role } });
  const { status } = await sendStaffInvitation(user, roleRow.name);
  return { ...user, invitation: status };
}

export async function updateStaff(req, id, { name, phone, role }) {
  const before = await findUser(id);
  if (before.role.code === 'CUSTOMER') throw badRequest('Customer accounts cannot be given a staff role.');
  const roleChanged = before.role.code !== role;
  if (roleChanged && id === req.user.id) throw badRequest('You cannot change your own role.');

  const roleRow = await prisma.role.findUniqueOrThrow({ where: { code: role } });
  return prisma.$transaction(async (tx) => {
    if (roleChanged && before.role.code === 'SYSTEM_ADMIN') await keepOneAdmin(tx, id);
    const user = await tx.user.update({ where: { id }, data: { name, phone, roleId: roleRow.id }, select: FIELDS });
    const diff = changes(
      { name: before.name, phone: before.phone, role: before.role.code }, { name, phone, role }, ['name', 'phone', 'role'],
    );
    if (diff) await audit(req, { action: roleChanged ? 'ROLE_CHANGED' : 'STAFF_UPDATED', entity: 'User', entityId: id, ...diff }, tx);
    if (roleChanged) await endAllSessions(id, { tx });
    return user;
  });
}

export async function setStatus(req, id, { status, reason }) {
  const before = await findUser(id);
  if (id === req.user.id) throw badRequest('You cannot suspend your own account.');
  return prisma.$transaction(async (tx) => {
    if (status === 'SUSPENDED') {
      if (before.role.code === 'SYSTEM_ADMIN') await keepOneAdmin(tx, id);
      await endAllSessions(id, { tx });
    }
    const user = await tx.user.update({ where: { id }, data: { status }, select: FIELDS });
    await audit(req, {
      action: status === 'SUSPENDED' ? 'ACCOUNT_SUSPENDED' : 'ACCOUNT_ACTIVATED',
      entity: 'User', entityId: id, oldValues: { status: before.status }, newValues: { status, reason },
    }, tx);
    return user;
  });
}

async function keepOneAdmin(tx, exceptId) {
  // Locking the administrator rows stops two admins removing each other at once.
  await tx.$queryRaw`SELECT u.id FROM "User" u JOIN "Role" r ON r.id = u."roleId" WHERE r.code = 'SYSTEM_ADMIN' FOR UPDATE OF u`;
  const others = await tx.user.count({
    where: { role: { code: 'SYSTEM_ADMIN' }, status: 'ACTIVE', id: { not: exceptId } },
  });
  if (!others) throw badRequest('The system needs at least one active administrator.');
}

export async function unlock(req, id) {
  await findUser(id);
  await audit(req, { action: 'ACCOUNT_UNLOCKED', entity: 'User', entityId: id });
  return prisma.user.update({ where: { id }, data: { lockedUntil: null, failedLoginAttempts: 0 }, select: FIELDS });
}

export async function sendPasswordLink(req, id) {
  const user = await findUser(id);
  if (user.status !== 'ACTIVE') throw badRequest('Activate the account before sending a password link.');
  const { status } = await sendResetLink(user);
  await audit(req, { action: 'PASSWORD_LINK_SENT', entity: 'User', entityId: id });
  return { email: status };
}
