import { Router } from 'express';
import { z } from 'zod';
import { ok } from '../../../core/http.js';
import { validate } from '../../../middleware/validate.js';
import { readSession, submitOutcome } from './gateway.service.js';

// Like a real hosted payment page, these routes do not use the shop's sign-in.
// The long random session token in the address is the key.
const params = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/, 'This payment link is not valid.') });
const body = z.object({
  outcome: z.enum(['SUCCESS', 'FAILED', 'CANCELLED', 'PENDING', 'TIMEOUT', 'NETWORK_ERROR'], { error: 'Choose a result.' }),
});

export const gatewayRoutes = Router();

gatewayRoutes.get('/sessions/:token', validate({ params }), async (req, res) => {
  ok(res, await readSession(req.valid.params.token));
});

gatewayRoutes.post('/sessions/:token/complete', validate({ params, body }), async (req, res) => {
  ok(res, await submitOutcome(req.valid.params.token, req.valid.body.outcome));
});
