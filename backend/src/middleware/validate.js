import { z } from 'zod';
import { badRequest } from '../core/errors.js';

/**
 * Checks the request before the controller runs.
 *   validate({ body: schema, query: schema, params: schema })
 * The cleaned values are placed in req.valid. Unknown fields are dropped, so
 * a user can never set a field the form does not offer, such as their role.
 */
export const validate = (schemas) => (req, res, next) => {
  req.valid = {};
  const problems = {};
  for (const [part, schema] of Object.entries(schemas)) {
    const result = schema.safeParse(req[part] ?? {});
    if (result.success) {
      req.valid[part] = result.data;
    } else {
      for (const issue of result.error.issues) {
        problems[issue.path.join('.') || part] ??= issue.message;
      }
    }
  }
  if (Object.keys(problems).length) {
    return next(badRequest('Please check the highlighted fields.', problems, 'VALIDATION_ERROR'));
  }
  return next();
};

// Building blocks used by many modules.
export const idParam = z.object({ id: z.coerce.number().int().positive() });

export const text = (max, label = 'This field') =>
  z.string({ error: `${label} is required.` }).trim().min(1, `${label} is required.`).max(max, `${label} is too long.`);

export const optionalText = (max) =>
  z.string().trim().max(max).nullish().transform((value) => value || null);

export const phone = z.string({ error: 'Enter a phone number.' }).trim()
  .transform((value) => value.replace(/[\s-]/g, ''))
  .refine((value) => /^(0\d{9}|\+94\d{9})$/.test(value), 'Enter a valid Sri Lankan phone number, for example 0771234567.');

export const email = z.string({ error: 'Enter an email address.' }).trim().toLowerCase().pipe(z.email('Enter a valid email address.'));

export const money = z.coerce.number({ error: 'Enter an amount.' }).min(0, 'The amount cannot be negative.')
  .max(10_000_000, 'The amount is too large.')
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, 'Use at most two decimal places.');

export const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the date format YYYY-MM-DD.')
  .refine((value) => !Number.isNaN(Date.parse(value)), 'This date does not exist.');

export const flag = z.enum(['true', 'false']).transform((value) => value === 'true');

export const paging = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
};

// An empty ?status= in the address bar means "no filter".
export const emptyToUndefined = (schema) => z.preprocess((value) => (value === '' ? undefined : value), schema);
