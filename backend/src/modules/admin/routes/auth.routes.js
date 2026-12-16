import { Router } from 'express';
import { validate } from '../../../middleware/validate.js';
import { authLimit, emailLimit } from '../../../middleware/rateLimit.js';
import { requireAuth } from '../middleware/auth.js';
import * as auth from '../controllers/auth.controller.js';
import {
  changePasswordSchema, forgotSchema, loginSchema, profileSchema, registerSchema, resetSchema,
} from '../validation/auth.validation.js';

export const authRoutes = Router();

authRoutes.post('/register', authLimit, validate({ body: registerSchema }), auth.register);
authRoutes.post('/login', authLimit, validate({ body: loginSchema }), auth.login);
authRoutes.post('/logout', auth.logout);
authRoutes.get('/me', auth.me);
authRoutes.post('/forgot-password', emailLimit, validate({ body: forgotSchema }), auth.forgotPassword);
authRoutes.post('/reset-password', authLimit, validate({ body: resetSchema }), auth.resetPassword);
authRoutes.put('/profile', requireAuth, validate({ body: profileSchema }), auth.updateProfile);
authRoutes.put('/password', requireAuth, authLimit, validate({ body: changePasswordSchema }), auth.changePassword);
