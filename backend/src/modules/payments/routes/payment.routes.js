import { Router } from 'express';
import { z } from 'zod';
import { ok } from '../../../core/http.js';
import { receiveFile } from '../../../core/uploads.js';
import { uploadLimit } from '../../../middleware/rateLimit.js';
import { validate } from '../../../middleware/validate.js';
import { requirePermission } from '../../admin/middleware/auth.js';
import { receiveCallback } from '../services/callback.service.js';
import { payAgain, paymentOptions, paymentResult, uploadSlip } from '../services/payment.service.js';

const orderParams = z.object({ orderNumber: z.string().max(30) });
const refParams = z.object({ ref: z.string().max(60) });
const methodSchema = z.object({ method: z.enum(['COD', 'BANK_TRANSFER', 'VINT_PAY'], { error: 'Choose a payment method.' }) });

export const paymentRoutes = Router();
const customer = requirePermission('shop.order');

paymentRoutes.get('/payments/options', customer, async (req, res) => ok(res, await paymentOptions()));

// Called by the gateway, not by a browser. Protected by its signature.
paymentRoutes.post('/payments/vintpay/callback', async (req, res) => {
  ok(res, await receiveCallback({ rawBody: req.rawBody, signature: req.get('x-vintpay-signature') }));
});

paymentRoutes.get('/payments/:ref/result', customer, validate({ params: refParams }), async (req, res) => {
  ok(res, await paymentResult(req.user.id, req.valid.params.ref));
});

paymentRoutes.post('/orders/:orderNumber/payments', customer, validate({ params: orderParams, body: methodSchema }), async (req, res) => {
  ok(res, await payAgain(req, req.valid.params.orderNumber, req.valid.body.method));
});

paymentRoutes.post('/orders/:orderNumber/slip', customer, uploadLimit, receiveFile('slip'), validate({ params: orderParams }), async (req, res) => {
  await uploadSlip(req, req.valid.params.orderNumber, req.file);
  ok(res, { message: 'Thank you. Our team will check your slip.' });
});
