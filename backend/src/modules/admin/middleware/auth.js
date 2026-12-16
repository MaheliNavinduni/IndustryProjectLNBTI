// Who is making this request, and are they allowed to?
import { forbidden, unauthorized } from '../../../core/errors.js';
import { COOKIE, clearCookie, readSession } from '../services/session.service.js';

/** Finds the signed-in user, if any. Never blocks a request by itself. */
export async function attachUser(req, res, next) {
  const token = req.cookies?.[COOKIE];
  if (token) {
    const { user, sessionId, expired } = await readSession(token);
    if (user) {
      req.user = user;
      req.sessionId = sessionId;
    } else {
      req.sessionExpired = expired;
      clearCookie(res);
    }
  }
  next();
}

/** Allows only signed-in users. */
export function requireAuth(req, res, next) {
  if (req.user) return next();
  return next(
    req.sessionExpired
      ? unauthorized('Your session has ended. Please sign in again.', 'SESSION_EXPIRED')
      : unauthorized(),
  );
}

/** Allows only users whose role has at least one of the given permissions. */
export const requirePermission = (...codes) => (req, res, next) => {
  if (!req.user) return requireAuth(req, res, next);
  if (codes.some((code) => req.user.permissions.includes(code))) return next();
  return next(forbidden());
};
