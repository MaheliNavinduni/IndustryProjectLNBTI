import bcrypt from 'bcrypt';
import { env } from '../../../config/env.js';
import { prisma } from '../../../core/prisma.js';
import { audit } from '../../../core/audit.js';
import { randomToken, sha256 } from '../../../core/crypto.js';
import { dateOnly } from '../../../core/dates.js';
import { AppError, badRequest, conflict, unauthorized } from '../../../core/errors.js';
import { button, escapeHtml, sendMail } from '../../../core/mailer.js';
import { endAllSessions } from './session.service.js';

const HASH_ROUNDS = 12;
const MAX_FAILED = 5;
const LOCK_MINUTES = 15;
const RESET_MINUTES = 60;
const INVITE_MINUTES = 48 * 60;

export const hashPassword = (password) => bcrypt.hash(password, HASH_ROUNDS);

// Compared against when the email is unknown, so that both cases take the same
// time and an attacker cannot find out which emails have accounts.
const dummyHash = bcrypt.hashSync(randomToken(16), HASH_ROUNDS);

export async function registerCustomer(req, { name, email, phone, dateOfBirth, password }) {
  if (await prisma.user.findUnique({ where: { email } })) {
    throw conflict('An account with this email already exists. Please sign in instead.', { email: 'This email is already registered.' }, 'EMAIL_TAKEN');
  }
  const role = await prisma.role.findUniqueOrThrow({ where: { code: 'CUSTOMER' } });
  const passwordHash = await hashPassword(password);
  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        name, email, phone, passwordHash, roleId: role.id,
        customerProfile: { create: { dateOfBirth: dateOnly(dateOfBirth), ageConfirmedAt: new Date() } },
        cart: { create: {} },
      },
      include: { role: true },
    });
    await audit({ ip: req.ip, user: created }, { action: 'CUSTOMER_REGISTERED', entity: 'User', entityId: created.id }, tx);
    return created;
  });
  sendMail({
    to: email,
    subject: 'Welcome to VINT Wine',
    heading: `Welcome, ${name}`,
    body: `<p>Your account is ready. You can now order our wines and glasses online.</p>${button(`${env.CLIENT_URL}/shop`, 'Browse the collection')}`,
  });
  return user;
}

export async function login(req, { email, password }) {
  const user = await prisma.user.findUnique({ where: { email }, include: { role: true } });
  const record = (success, reason) =>
    prisma.loginAttempt.create({ data: { userId: user?.id, email, success, reason, ipAddress: req.ip } });

  if (user?.lockedUntil && user.lockedUntil > new Date()) {
    await record(false, 'ACCOUNT_LOCKED');
    throw lockedError(user.lockedUntil);
  }

  const matches = await bcrypt.compare(password, user?.passwordHash ?? dummyHash);
  if (!user || !matches) {
    await record(false, user ? 'WRONG_PASSWORD' : 'UNKNOWN_EMAIL');
    if (user) await countFailure(req, user);
    throw unauthorized('The email or password is incorrect.', 'INVALID_CREDENTIALS');
  }
  if (user.status !== 'ACTIVE') {
    await record(false, 'ACCOUNT_SUSPENDED');
    throw new AppError(403, 'ACCOUNT_SUSPENDED', 'This account is suspended. Please contact VINT Wine.');
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() },
  });
  await record(true, null);
  return user;
}

async function countFailure(req, user) {
  // A lock that has already ended starts a fresh count.
  const restart = user.lockedUntil && user.lockedUntil <= new Date();
  const { failedLoginAttempts } = await prisma.user.update({
    where: { id: user.id },
    data: restart ? { failedLoginAttempts: 1, lockedUntil: null } : { failedLoginAttempts: { increment: 1 } },
  });
  if (failedLoginAttempts >= MAX_FAILED) {
    const lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000);
    await prisma.user.update({ where: { id: user.id }, data: { lockedUntil, failedLoginAttempts: 0 } });
    await audit({ ip: req.ip }, { action: 'ACCOUNT_LOCKED', entity: 'User', entityId: user.id, newValues: { lockedUntil } });
    throw lockedError(lockedUntil);
  }
}

const lockedError = (until) =>
  new AppError(423, 'ACCOUNT_LOCKED',
    `Too many failed attempts. Try again in ${Math.max(1, Math.ceil((until - Date.now()) / 60000))} minutes.`);

/** Creates a one-time link. Only the hash of the token is saved. */
async function createPasswordLink(userId, minutes) {
  const token = randomToken();
  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { userId, usedAt: null } }),
    prisma.passwordResetToken.create({
      data: { userId, tokenHash: sha256(token), expiresAt: new Date(Date.now() + minutes * 60 * 1000) },
    }),
  ]);
  return `${env.CLIENT_URL}/reset-password?token=${token}`;
}

/** Always behaves the same for the caller, whether or not the email exists. */
export async function requestPasswordReset(email) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.status !== 'ACTIVE') return;
  await sendResetLink(user);
}

export async function sendResetLink(user) {
  const link = await createPasswordLink(user.id, RESET_MINUTES);
  return sendMail({
    to: user.email,
    required: true,
    subject: 'Reset your VINT Wine password',
    heading: 'Reset your password',
    body: `<p>Hello ${escapeHtml(user.name)},</p><p>Use the button below to choose a new password. The link works once and expires in ${RESET_MINUTES} minutes.</p>${button(link, 'Choose a new password')}<p>If you did not ask for this, you can ignore this email.</p>`,
  });
}

export async function sendStaffInvitation(user, roleName) {
  const link = await createPasswordLink(user.id, INVITE_MINUTES);
  return sendMail({
    to: user.email,
    required: true,
    subject: 'Your VINT Wine staff account',
    heading: 'Set up your staff account',
    body: `<p>Hello ${escapeHtml(user.name)},</p><p>A staff account with the role <strong>${escapeHtml(roleName)}</strong> was created for you. Choose a password within 48 hours to start using it.</p>${button(link, 'Set my password')}`,
  });
}

export async function resetPassword(req, { token, password }) {
  const tokenHash = sha256(token);
  const passwordHash = await hashPassword(password);
  await prisma.$transaction(async (tx) => {
    // Marking the token as used first means it cannot be used twice at once.
    const used = await tx.passwordResetToken.updateMany({
      where: { tokenHash, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    if (!used.count) throw badRequest('This link has expired or was already used. Please request a new one.', undefined, 'INVALID_TOKEN');
    const { userId } = await tx.passwordResetToken.findUniqueOrThrow({ where: { tokenHash } });
    await tx.user.update({ where: { id: userId }, data: { passwordHash, failedLoginAttempts: 0, lockedUntil: null } });
    await endAllSessions(userId, { tx });
    await audit({ ip: req.ip, user: { id: userId } }, { action: 'PASSWORD_RESET', entity: 'User', entityId: userId }, tx);
  });
}

export async function changePassword(req, { currentPassword, newPassword }) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user.id } });
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw badRequest('Your current password is incorrect.', { currentPassword: 'This password is incorrect.' });
  }
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(newPassword) } });
  await endAllSessions(user.id, { except: req.sessionId });
  await audit(req, { action: 'PASSWORD_CHANGED', entity: 'User', entityId: user.id });
}

export const updateProfile = (userId, { name, phone }) =>
  prisma.user.update({ where: { id: userId }, data: { name, phone }, select: { name: true, phone: true } });
