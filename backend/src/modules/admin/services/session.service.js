// Sessions use a signed JWT in an httpOnly cookie, which page scripts cannot
// read. The JWT only points to a Session row, so an account can be signed out
// immediately when it is suspended or its password changes.
import jwt from 'jsonwebtoken';
import { env } from '../../../config/env.js';
import { prisma } from '../../../core/prisma.js';
import { randomToken } from '../../../core/crypto.js';

export const COOKIE = 'vint_session';
const MINUTE = 60 * 1000;
export const STAFF_IDLE_MINUTES = 30;
const STAFF_MAX_HOURS = 12;
const CUSTOMER_DAYS = 7;

const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: env.isProduction, path: '/' };

export const clearCookie = (res) => res.clearCookie(COOKIE, cookieOptions);

const isStaff = (roleCode) => roleCode !== 'CUSTOMER';

export async function startSession(req, res, user) {
  const staff = isStaff(user.role.code);
  const lifetime = staff ? STAFF_MAX_HOURS * 60 * MINUTE : CUSTOMER_DAYS * 24 * 60 * MINUTE;
  const session = await prisma.session.create({
    data: {
      id: randomToken(24),
      userId: user.id,
      ipAddress: req.ip,
      userAgent: req.get('user-agent')?.slice(0, 250),
      expiresAt: new Date(Date.now() + lifetime),
    },
  });
  const token = jwt.sign({ sid: session.id }, env.JWT_SECRET, {
    algorithm: 'HS256', expiresIn: Math.floor(lifetime / 1000),
  });
  // Staff cookies disappear when the browser closes. Customer cookies stay.
  res.cookie(COOKIE, token, staff ? cookieOptions : { ...cookieOptions, maxAge: lifetime });
}

export async function readSession(token) {
  let sid;
  try {
    ({ sid } = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }));
  } catch {
    return { expired: true };
  }
  const session = await prisma.session.findUnique({
    where: { id: String(sid) },
    include: { user: { include: { role: { include: { permissions: { include: { permission: true } } } } } } },
  });
  const now = Date.now();
  if (!session || session.revokedAt || session.expiresAt.getTime() <= now) return { expired: true };

  const { user } = session;
  if (user.status !== 'ACTIVE') return { expired: true };

  const idle = now - session.lastSeenAt.getTime();
  if (isStaff(user.role.code) && idle > STAFF_IDLE_MINUTES * MINUTE) {
    await endSession(session.id);
    return { expired: true };
  }
  // Saving the time at most once a minute avoids a database write per request.
  if (idle > MINUTE) {
    await prisma.session.updateMany({ where: { id: session.id }, data: { lastSeenAt: new Date() } });
  }
  return {
    sessionId: session.id,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role.code,
      roleName: user.role.name,
      permissions: user.role.permissions.map((row) => row.permission.code),
    },
  };
}

export const endSession = (id) =>
  prisma.session.updateMany({ where: { id, revokedAt: null }, data: { revokedAt: new Date() } });

/** Signs a user out everywhere, optionally keeping the current session. */
export const endAllSessions = (userId, { except, tx = prisma } = {}) =>
  tx.session.updateMany({
    where: { userId, revokedAt: null, ...(except ? { id: { not: except } } : {}) },
    data: { revokedAt: new Date() },
  });
