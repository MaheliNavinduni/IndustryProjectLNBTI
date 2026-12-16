// Receives payment notifications from the gateway. Nothing in a callback is
// trusted until all of these checks pass:
//   1. the signature proves that the gateway sent it
//   2. it belongs to one of our payments, for the same amount and currency
//   3. this exact event was not handled before
//   4. the gateway confirms the same result when we ask it directly
import { z } from 'zod';
import { prisma } from '../../../core/prisma.js';
import { hmac, safeEqual } from '../../../core/crypto.js';
import { AppError, badRequest, conflict, notFound, unauthorized } from '../../../core/errors.js';
import { getWebhookSecret } from '../../../core/settings.js';
import * as gateway from '../vintpay/gateway.service.js';
import { applyGatewayResult, lockOrder } from './payment.service.js';

const callbackSchema = z.object({
  eventId: z.string().min(8).max(100),
  transactionId: z.string().max(60),
  merchantRef: z.string().max(60),
  status: z.enum(['PROCESSING', 'SUCCEEDED', 'FAILED', 'CANCELLED', 'EXPIRED']),
  amount: z.string().regex(/^\d+\.\d{2}$/),
  currency: z.string().length(3),
});

export async function receiveCallback({ rawBody, signature }) {
  const expected = hmac(rawBody ?? '', await getWebhookSecret());
  if (!signature || !safeEqual(signature, expected)) {
    await reject(null, 'The signature is not valid', { received: String(rawBody).slice(0, 500) });
    throw unauthorized('The callback signature is not valid.', 'INVALID_SIGNATURE');
  }

  const parsed = callbackSchema.safeParse(JSON.parse(rawBody));
  if (!parsed.success) {
    await reject(null, 'The callback is not complete', {});
    throw badRequest('The callback is not complete.', undefined, 'INVALID_CALLBACK');
  }
  const callback = parsed.data;
  const payment = await prisma.payment.findUnique({ where: { transactionRef: callback.merchantRef } });
  if (!payment) {
    await reject(null, 'Unknown payment reference', callback);
    throw notFound('Payment');
  }

  const transaction = await gateway.queryTransaction(callback.merchantRef);
  try {
    return await prisma.$transaction(async (tx) => {
      // The lock makes simultaneous copies of one callback wait for each other.
      const order = await lockOrder(tx, { id: payment.orderId });
      if (await tx.paymentEvent.findUnique({ where: { gatewayEventId: callback.eventId } })) {
        await tx.paymentEvent.create({
          data: {
            paymentId: payment.id, type: 'CALLBACK_RECEIVED', callbackStatus: 'DUPLICATE',
            message: 'Already processed, so nothing was changed', payload: callback,
          },
        });
        return { status: 'DUPLICATE' };
      }

      if (!transaction || transaction.id !== callback.transactionId || transaction.status !== callback.status) {
        throw conflict('The gateway does not confirm this callback.', undefined, 'CALLBACK_NOT_CONFIRMED');
      }
      if (payment.amount.toFixed(2) !== callback.amount || payment.currency !== callback.currency) {
        throw conflict('The callback amount does not match the order.', undefined, 'AMOUNT_MISMATCH');
      }

      await tx.paymentEvent.create({
        data: {
          paymentId: payment.id, type: 'CALLBACK_RECEIVED', callbackStatus: 'PROCESSED',
          gatewayEventId: callback.eventId, message: transaction.resultMessage, payload: callback,
        },
      });
      const fresh = await tx.payment.findUniqueOrThrow({ where: { id: payment.id } });
      await applyGatewayResult(tx, order, fresh, transaction);
      return { status: 'PROCESSED' };
    });
  } catch (error) {
    if (error instanceof AppError) await reject(payment.id, error.message, callback);
    throw error;
  }
}

const reject = (paymentId, message, payload) =>
  prisma.paymentEvent.create({
    data: { paymentId, type: 'CALLBACK_RECEIVED', callbackStatus: 'REJECTED', message, payload },
  });
