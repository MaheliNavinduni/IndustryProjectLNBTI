// The shop's record of payments. One order can have several attempts; the
// order keeps a copy of the latest method and status.
import { prisma } from '../../../core/prisma.js';
import { audit } from '../../../core/audit.js';
import { randomCode } from '../../../core/crypto.js';
import { toDay } from '../../../core/dates.js';
import { conflict, notFound } from '../../../core/errors.js';
import { getSettings, isPlaceholder } from '../../../core/settings.js';
import { saveImage, removeFile } from '../../../core/uploads.js';
import * as gateway from '../vintpay/gateway.service.js';

const FIRST_STATUS = { COD: 'PENDING_COLLECTION', BANK_TRANSFER: 'AWAITING_SLIP', VINT_PAY: 'INITIATED' };

// While one of these is the latest status the customer may pay again.
const CAN_PAY_AGAIN = ['PENDING_COLLECTION', 'AWAITING_SLIP', 'REJECTED', 'INITIATED', 'FAILED', 'CANCELLED', 'TIMED_OUT'];

/**
 * Locks one order until the transaction ends. Every change to an order or to
 * its payments starts here, so two changes can never overlap.
 */
export async function lockOrder(tx, where) {
  const found = await tx.order.findFirst({ where, select: { id: true } });
  if (!found) throw notFound('Order');
  await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${found.id} FOR UPDATE`;
  return tx.order.findUniqueOrThrow({
    where: { id: found.id },
    include: { items: true, delivery: true, payments: { orderBy: { id: 'desc' }, take: 1 } },
  });
}

/** Adds a payment attempt and makes it the order's current payment. */
export async function createPayment(tx, order, method) {
  const status = FIRST_STATUS[method];
  const payment = await tx.payment.create({
    data: {
      orderId: order.id,
      method,
      status,
      amount: order.totalAmount,
      transactionRef: `VTX-${toDay().replaceAll('-', '')}-${randomCode(10)}`,
      events: { create: { type: 'PAYMENT_CREATED', message: `Payment method: ${method}` } },
    },
  });
  await tx.order.update({ where: { id: order.id }, data: { paymentMethod: method, paymentStatus: status } });
  return payment;
}

/** The only function that changes a payment's status. Keeps the order in step. */
export async function setPaymentStatus(tx, payment, status, { data = {}, event }) {
  const updated = await tx.payment.update({ where: { id: payment.id }, data: { status, ...data } });
  await tx.paymentEvent.create({
    data: { paymentId: payment.id, type: 'STATUS_CHANGED', message: `${payment.status} to ${status}`, ...event },
  });
  const latest = await tx.payment.findFirst({
    where: { orderId: payment.orderId }, orderBy: { id: 'desc' }, select: { id: true },
  });
  if (latest.id === payment.id) {
    await tx.order.update({ where: { id: payment.orderId }, data: { paymentStatus: status } });
  }
  return updated;
}

/** Opens the VINT Pay page for a payment, or finds the one already open. */
export async function openVintPay(payment) {
  const existing = await gateway.queryTransaction(payment.transactionRef);
  const transaction = existing ?? (await gateway.createSession({
    paymentId: payment.id, merchantRef: payment.transactionRef, amount: payment.amount, currency: payment.currency,
  }));
  if (!existing) {
    await prisma.paymentEvent.create({
      data: { paymentId: payment.id, type: 'GATEWAY_SESSION_OPENED', message: transaction.id },
    });
  }
  return gateway.checkoutUrl(transaction);
}

/** The customer retries a payment or picks another method for an unpaid order. */
export async function payAgain(req, orderNumber, method) {
  const where = { orderNumber, userId: req.user.id };
  const current = await prisma.order.findFirst({ where, include: { payments: { orderBy: { id: 'desc' }, take: 1 } } });
  if (!current) throw notFound('Order');
  // Learn about an expired or finished session before deciding anything.
  if (current.payments[0].status === 'INITIATED') await verifyWithGateway(current.payments[0].id);

  const payment = await prisma.$transaction(async (tx) => {
    const order = await lockOrder(tx, where);
    const [latest] = order.payments;
    if (order.status !== 'PENDING' || !CAN_PAY_AGAIN.includes(latest.status)) {
      throw conflict('This order cannot be paid again right now. Please refresh the page.', undefined, 'PAYMENT_NOT_ALLOWED');
    }
    const stillOpen = ['INITIATED', 'AWAITING_SLIP', 'REJECTED', 'PENDING_COLLECTION'].includes(latest.status);
    if (stillOpen && latest.method === method) return latest;
    if (stillOpen) await closeUnpaid(tx, latest, 'The customer chose another payment method');
    const created = await createPayment(tx, order, method);
    await audit(req, {
      action: 'PAYMENT_RESTARTED', entity: 'Order', entityId: orderNumber,
      oldValues: { method: latest.method, status: latest.status }, newValues: { method, reference: created.transactionRef },
    }, tx);
    return created;
  });
  return { method, transactionRef: payment.transactionRef, redirectUrl: method === 'VINT_PAY' ? await openVintPay(payment) : null };
}

/** Closes a payment for which no money was received. */
export async function closeUnpaid(tx, payment, message) {
  if (payment.status === 'INITIATED') {
    const session = await gateway.queryTransaction(payment.transactionRef, tx);
    const finished = session && !['OPEN', 'EXPIRED'].includes(session.status);
    if (finished || (session?.status === 'OPEN' && !(await gateway.cancelSession(payment.transactionRef, tx)))) {
      throw conflict('The online payment has just been completed. Please refresh the page.', undefined, 'PAYMENT_JUST_COMPLETED');
    }
  }
  return setPaymentStatus(tx, payment, 'CANCELLED', { event: { message } });
}

const RESULT = { PROCESSING: 'PENDING', SUCCEEDED: 'PAID', FAILED: 'FAILED', CANCELLED: 'CANCELLED', EXPIRED: 'TIMED_OUT' };

/**
 * Applies what the gateway says to our payment. The order must be locked.
 * A finished payment never changes again, whatever arrives later.
 */
export async function applyGatewayResult(tx, order, payment, transaction, event = {}) {
  const status = RESULT[transaction.status];
  if (!status || status === payment.status || !['INITIATED', 'PENDING'].includes(payment.status)) return payment;
  if (!payment.amount.equals(transaction.amount) || payment.currency !== transaction.currency) {
    throw conflict('The gateway amount does not match the order amount.', undefined, 'AMOUNT_MISMATCH');
  }
  const paid = status === 'PAID';
  // Money that arrives for a cancelled order has to be paid back.
  const finalStatus = paid && order.status === 'CANCELLED' ? 'REFUND_DUE' : status;
  const updated = await setPaymentStatus(tx, payment, finalStatus, {
    data: paid ? { paidAt: transaction.completedAt, verifiedAt: new Date(), failureReason: null }
      : { failureReason: transaction.resultMessage },
    event: { ...event, message: event.message ?? transaction.resultMessage },
  });
  await audit(null, {
    action: 'PAYMENT_STATUS_CHANGED', entity: 'Payment', entityId: payment.transactionRef,
    oldValues: { status: payment.status }, newValues: { status: finalStatus, gatewayTransaction: transaction.id },
  }, tx);
  return updated;
}

/** Asks the gateway for the real result and updates our payment if needed. */
export async function verifyWithGateway(paymentId) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) throw notFound('Payment');
  if (payment.method !== 'VINT_PAY' || !['INITIATED', 'PENDING'].includes(payment.status)) return payment;
  const transaction = await gateway.queryTransaction(payment.transactionRef);
  if (!transaction) return payment;
  return prisma.$transaction(async (tx) => {
    const order = await lockOrder(tx, { id: payment.orderId });
    const fresh = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
    return applyGatewayResult(tx, order, fresh, transaction, { type: 'VERIFIED_WITH_GATEWAY' });
  });
}

/** Used by the result page after the customer returns from VINT Pay. */
export async function paymentResult(userId, transactionRef) {
  const found = await prisma.payment.findFirst({ where: { transactionRef, order: { userId } }, select: { id: true } });
  if (!found) throw notFound('Payment');
  await verifyWithGateway(found.id);
  const payment = await prisma.payment.findUniqueOrThrow({
    where: { id: found.id },
    include: {
      order: { select: { orderNumber: true, status: true, totalAmount: true, paymentStatus: true } },
      gatewayTransaction: { select: { id: true, sessionToken: true, status: true, resultMessage: true, completedAt: true } },
    },
  });
  const { gatewayTransaction: transaction, order } = payment;
  return {
    transactionRef: payment.transactionRef,
    status: payment.status,
    amount: payment.amount,
    currency: payment.currency,
    paidAt: payment.paidAt,
    message: transaction?.resultMessage ?? null,
    gatewayTransactionId: transaction?.id ?? null,
    order,
    canRetry: order.status === 'PENDING' && order.paymentStatus === payment.status
      && ['FAILED', 'CANCELLED', 'TIMED_OUT', 'INITIATED'].includes(payment.status),
    // Lets the demonstration finish a payment that was left as "pending".
    sandboxUrl: transaction?.status === 'PROCESSING' ? gateway.checkoutUrl(transaction) : null,
  };
}

/** The customer sends a photo of the bank transfer slip. */
export async function uploadSlip(req, orderNumber, file) {
  const where = { orderNumber, userId: req.user.id };
  if (!(await prisma.order.findFirst({ where, select: { id: true } }))) throw notFound('Order');
  const slipFile = await saveImage('slips', file);
  try {
    const oldFile = await prisma.$transaction(async (tx) => {
      const order = await lockOrder(tx, where);
      const [payment] = order.payments;
      if (order.status !== 'PENDING' || payment.method !== 'BANK_TRANSFER'
        || !['AWAITING_SLIP', 'REJECTED', 'SLIP_SUBMITTED'].includes(payment.status)) {
        throw conflict('A payment slip cannot be uploaded for this order.', undefined, 'SLIP_NOT_ALLOWED');
      }
      await setPaymentStatus(tx, payment, 'SLIP_SUBMITTED', {
        data: { slipFile, slipUploadedAt: new Date(), rejectionReason: null },
        event: { type: 'SLIP_UPLOADED', message: 'Waiting for staff to check the slip' },
      });
      return payment.slipFile;
    });
    await removeFile('slips', oldFile);
  } catch (error) {
    await removeFile('slips', slipFile);
    throw error;
  }
}

/** What the checkout page needs to offer the three payment methods. */
export async function paymentOptions() {
  const settings = await getSettings();
  return {
    vintPayEnabled: settings['vintpay.enabled'] === 'true',
    bank: bankDetails(settings),
  };
}

export const bankDetails = (settings) => ({
  ready: !isPlaceholder(settings['bank.accountNumber']),
  bankName: settings['bank.bankName'],
  branch: settings['bank.branch'],
  accountName: settings['bank.accountName'],
  accountNumber: settings['bank.accountNumber'],
  instructions: settings['bank.instructions'],
});
