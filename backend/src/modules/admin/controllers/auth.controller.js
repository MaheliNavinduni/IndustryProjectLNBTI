import { created, ok } from '../../../core/http.js';
import * as auth from '../services/auth.service.js';
import { clearCookie, endSession, readSession, startSession, COOKIE } from '../services/session.service.js';

const publicUser = async (req, res, user) => {
  await startSession(req, res, user);
  return { id: user.id, name: user.name, email: user.email, role: user.role.code };
};

export async function register(req, res) {
  const user = await auth.registerCustomer(req, req.valid.body);
  created(res, await publicUser(req, res, user));
}

export async function login(req, res) {
  // Signing in again replaces the old session instead of leaving it open.
  if (req.sessionId) await endSession(req.sessionId);
  const user = await auth.login(req, req.valid.body);
  ok(res, await publicUser(req, res, user));
}

export async function logout(req, res) {
  if (req.cookies?.[COOKIE]) {
    const { sessionId } = await readSession(req.cookies[COOKIE]);
    if (sessionId) await endSession(sessionId);
  }
  clearCookie(res);
  ok(res);
}

// Visitors who are not signed in get null rather than an error.
export const me = (req, res) => ok(res, req.user ?? null);

export async function forgotPassword(req, res) {
  await auth.requestPasswordReset(req.valid.body.email);
  ok(res, { message: 'If this email has an account, a reset link is on its way.' });
}

export async function resetPassword(req, res) {
  await auth.resetPassword(req, req.valid.body);
  ok(res, { message: 'Your password was changed. Please sign in.' });
}

export async function changePassword(req, res) {
  await auth.changePassword(req, req.valid.body);
  ok(res, { message: 'Your password was changed.' });
}

export async function updateProfile(req, res) {
  ok(res, await auth.updateProfile(req.user.id, req.valid.body));
}
