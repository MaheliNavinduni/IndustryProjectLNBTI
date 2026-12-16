import { z } from 'zod';
import { email, day, phone, text } from '../../../middleware/validate.js';
import { ageOn, isRealDay, toDay } from '../../../core/dates.js';
import { MINIMUM_AGE } from '../../../core/constants.js';

// bcrypt reads at most 72 bytes, so longer passwords are refused, not cut.
export const password = z.string({ error: 'Enter a password.' })
  .min(8, 'Use at least 8 characters.')
  .refine((value) => Buffer.byteLength(value) <= 72, 'Use at most 72 characters.')
  .refine((value) => /[a-z]/i.test(value) && /\d/.test(value), 'Use at least one letter and one number.');

export const registerSchema = z.object({
  name: text(100, 'Your name'),
  email,
  phone,
  dateOfBirth: day
    .refine((value) => isRealDay(value) && value < toDay() && value > '1900-01-01', 'Enter a valid date of birth.')
    .refine((value) => ageOn(value) >= MINIMUM_AGE, `You must be ${MINIMUM_AGE} years or older to register.`),
  ageConfirmed: z.literal(true, { error: `Please confirm that you are ${MINIMUM_AGE} or older.` }),
  password,
});

export const loginSchema = z.object({
  email,
  password: z.string({ error: 'Enter your password.' }).min(1, 'Enter your password.').max(200),
});

export const forgotSchema = z.object({ email });

export const resetSchema = z.object({ token: z.string().min(10).max(200), password });

export const changePasswordSchema = z.object({
  currentPassword: z.string({ error: 'Enter your current password.' }).min(1, 'Enter your current password.').max(200),
  newPassword: password,
});

export const profileSchema = z.object({ name: text(100, 'Your name'), phone });
