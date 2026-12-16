// VINT Pay - Payment Sandbox.
// A pretend payment gateway for demonstrations and testing. It never asks for
// card numbers, never contacts a bank and never moves real money.
import { env } from '../../../config/env.js';
import { prisma } from '../../../core/prisma.js';
import { hmac, randomCode, randomToken } from '../../../core/crypto.js';
import { AppError, conflict, notFound } from '../../../core/errors.js';
import { getSettings, getWebhookSecret } from '../../../core/settings.js';

let deliver = null;

/** The shop registers the function that receives signed callbacks. */
export const onCallback = (handler) => { deliver = handler; };

// What each choice on the VINT Pay page does to the transaction.
const OUTCOMES = {
  SUCCESS: { status: 'SUCCEEDED', code: '00', message: 'Payment approved' },
  FAILED: { status: 'FAILED', code: '51', message: 'The bank declined the payment' },
  CANCELLED: { status: 'CANCELLED', code: '17', message: 'The customer cancelled the payment' },
  PENDING: { status: 'PROCESSING', code: '09', message: 'The bank is still processing the payment' },
  TIMEOUT: { status: 'EXPIRED', code: '68', message: 'The payment session timed out' },
  NETWORK_ERROR: { status: 'FAILED', code: '91', message: 'The connection to the bank was lost' },
};

export async function createSession({ paymentId, merchantRef, amount, currency }) {
  const settings = await getSettings('vintpay.');
  if (settings['vintpay.enabled'] !== 'true') {
    throw new AppError(503, 'GATEWAY_DISABLED', 'Online payment is not available at the moment. Please choose another method.');
  }
  return prisma.gatewayTransaction.create({
    data: {
      id: `VPAY-${randomCode(16)}`,
      sessionToken: randomToken(32),
      paymentId,
      merchantRef,
      merchantId: settings['vintpay.merchantId'],
      amount,
      currency,
      expiresAt: new Date(Date.now() + Number(settings['vintpay.sessionMinutes']) * 60 * 1000),
    },
  });
}

export const checkoutUrl = (transaction) => `${env.CLIENT_URL}/vint-pay/${transaction.sessionToken}`;
const returnUrl = (transaction) => `${env.CLIENT_URL}/payment/result?ref=${encodeURIComponent(transaction.merchantRef)}`;

/** What the VINT Pay page may show. Nothing about the shop's customer. */
export async function readSession(sessionToken) {
  const transaction = await expireIfLate(await prisma.gatewayTransaction.findUnique({ where: { sessionToken } }));
  if (!transaction) throw notFound('Payment session');
  return {
    transactionId: transaction.id,
    merchantRef: transaction.merchantRef,
    amount: transaction.amount,
    currency: transaction.currency,
    status: transaction.status,
    resultMessage: transaction.resultMessage,
    expiresAt: transaction.expiresAt,
    returnUrl: returnUrl(transaction),
  };
}

/** Handles the button the customer pressed on the VINT Pay page. */
export async function submitOutcome(sessionToken, outcome) {
  const found = await expireIfLate(await prisma.gatewayTransaction.findUnique({ where: { sessionToken } }));
  if (!found) throw notFound('Payment session');
  const { status, code, message } = OUTCOMES[outcome];

  // A payment the bank is still processing can only end in success or failure.
  const from = ['SUCCESS', 'FAILED'].includes(outcome) ? ['OPEN', 'PROCESSING'] : ['OPEN'];
  const completedAt = status === 'PROCESSING' ? null : new Date();
  const { count } = await prisma.gatewayTransaction.updateMany({
    where: { id: found.id, status: { in: from } },
    data: {
      status, resultCode: code, resultMessage: message, completedAt,
      response: { gateway: 'VINT Pay Sandbox', simulatedOutcome: outcome, code, message, at: new Date().toISOString() },
    },
  });
  if (!count) throw conflict('This payment session is already closed.', undefined, 'SESSION_CLOSED');

  const transaction = await prisma.gatewayTransaction.findUniqueOrThrow({ where: { id: found.id } });
  // With a network error the callback gets lost on purpose. The shop must find
  // out the result by asking the gateway, which is what verification is for.
  if (outcome !== 'NETWORK_ERROR') await sendCallback(transaction);
  return { status, message, returnUrl: returnUrl(transaction) };
}

/** Server-to-server check: "what really happened to this payment?" */
export async function queryTransaction(merchantRef, db = prisma) {
  return expireIfLate(await db.gatewayTransaction.findUnique({ where: { merchantRef } }), { silent: true, db });
}

/** Closes an unused session. Returns false if the customer already finished it. */
export async function cancelSession(merchantRef, db = prisma) {
  const { count } = await db.gatewayTransaction.updateMany({
    where: { merchantRef, status: 'OPEN' },
    data: { status: 'CANCELLED', resultCode: '17', resultMessage: 'The shop closed the payment session', completedAt: new Date() },
  });
  return count > 0;
}

async function expireIfLate(transaction, { silent = false, db = prisma } = {}) {
  if (!transaction || transaction.status !== 'OPEN' || transaction.expiresAt > new Date()) return transaction;
  const { status, code, message } = OUTCOMES.TIMEOUT;
  const { count } = await db.gatewayTransaction.updateMany({
    where: { id: transaction.id, status: 'OPEN' },
    data: { status, resultCode: code, resultMessage: message, completedAt: new Date() },
  });
  const updated = await db.gatewayTransaction.findUniqueOrThrow({ where: { id: transaction.id } });
  if (count && !silent) await sendCallback(updated);
  return updated;
}

/** Builds the callback exactly as it would travel over the internet. */
export async function buildCallback(transaction) {
  const rawBody = JSON.stringify({
    eventId: `evt_${randomToken(12)}`,
    transactionId: transaction.id,
    merchantId: transaction.merchantId,
    merchantRef: transaction.merchantRef,
    status: transaction.status,
    amount: transaction.amount.toFixed(2),
    currency: transaction.currency,
    resultCode: transaction.resultCode,
    resultMessage: transaction.resultMessage,
    occurredAt: new Date().toISOString(),
  });
  return { rawBody, signature: hmac(rawBody, await getWebhookSecret()) };
}

async function sendCallback(transaction) {
  const { rawBody, signature } = await buildCallback(transaction);
  // The same function also serves POST /api/payments/vintpay/callback, so the
  // callback can be repeated or forged from Postman to test the protection.
  await deliver({ rawBody, signature }).catch((error) =>
    console.error(`VINT Pay callback for ${transaction.merchantRef} was not accepted:`, error.message));
}
