import { prisma } from '../../../core/prisma.js';
import { audit } from '../../../core/audit.js';
import { badRequest, notFound } from '../../../core/errors.js';

// Without these the administrator could lock everyone out of administration.
const ADMIN_MUST_KEEP = ['users.manage', 'roles.manage'];

export async function listRoles() {
  const [roles, permissions] = await Promise.all([
    prisma.role.findMany({
      orderBy: { level: 'asc' },
      include: { permissions: { include: { permission: true } }, _count: { select: { users: true } } },
    }),
    prisma.permission.findMany({ orderBy: { id: 'asc' } }),
  ]);
  return {
    permissions,
    roles: roles.map(({ permissions: granted, _count, ...role }) => ({
      ...role, userCount: _count.users, permissions: granted.map((row) => row.permission.code),
    })),
  };
}

export async function setRolePermissions(req, id, codes) {
  const role = await prisma.role.findUnique({
    where: { id }, include: { permissions: { include: { permission: true } } },
  });
  if (!role) throw notFound('Role');

  const wanted = await prisma.permission.findMany({ where: { code: { in: codes } } });
  if (wanted.length !== new Set(codes).size) throw badRequest('One of the permissions does not exist.');

  const isCustomer = role.code === 'CUSTOMER';
  if (wanted.some((permission) => (permission.module === 'customer') !== isCustomer)) {
    throw badRequest(isCustomer
      ? 'Customers can only have customer permissions.'
      : 'Shopping permissions belong to the Customer role only.');
  }
  if (role.code === 'SYSTEM_ADMIN' && !ADMIN_MUST_KEEP.every((code) => codes.includes(code))) {
    throw badRequest('The System Administrator must keep account and role management.');
  }

  await prisma.$transaction(async (tx) => {
    await tx.rolePermission.deleteMany({ where: { roleId: id } });
    await tx.rolePermission.createMany({ data: wanted.map((permission) => ({ roleId: id, permissionId: permission.id })) });
    await audit(req, {
      action: 'PERMISSIONS_CHANGED', entity: 'Role', entityId: role.code,
      oldValues: { permissions: role.permissions.map((row) => row.permission.code).sort() },
      newValues: { permissions: [...codes].sort() },
    }, tx);
  });
}
