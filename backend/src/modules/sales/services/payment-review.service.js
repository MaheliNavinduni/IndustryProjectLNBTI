// What staff do with payments: check slips, record cash and refunds, and
// watch online payments.
import { prisma } from '../../../core/prisma.js';
import { audit } from '../../../core/audit.js';
import { dayRange } from '../../../core/dates.js';
import { badRequest, conflict, notFound } from '../../../core/errors.js';
import { pageArgs, pageMeta } from '../../../core/http.js';
import { lockOrder, setPaymentStatus, verifyWithGateway } from '../../payments/services/payment.service.js';

export async function listPayments({ method, status, from, to, search, ...paging }) {
  const where = {
    method: method || undefined,
    status: status?.length ? { in: status } : undefined,
    createdAt: dayRange(from, to),
    ...(search
      ? { OR: [
          { transactionRef: { contains: search, mode: 'insensitive' } },
          { order: { orderNumber: { contains: search, mode: 'insensitive' } } },
          { order: { user: { name: { contains: search, mode: 'insensitive' } } } },
        ] }
      : {}),
  };
  const [total, payments] = await Promise.all([
    prisma.payment.count({ where }),
    prisma.payment.findMany({
      where,
      orderBy: { id: 'desc' },
      include: {
        order: { select: { orderNumber: true, status: true, user: { select: { name: true } } } },
        gatewayTransaction: { select: { id: true, status: true, resultMessage: true } },
      },
      ...pageArgs(paging),
    }),
  ]);
  return {
    payments: payments.map(({ slipFile, ...payment }) => ({ ...payment, hasSlip: Boolean(slipFile) })),
    meta: pageMeta(paging, total),
  };
}

/** Runs one change on a payment with its order locked, and audits it. */
async function changePayment(req, id, action, work) {
  const found = await prisma.payment.findUnique({ where: { id }, select: { orderId: true } });
  if (!found) throw notFound('Payment');
  await prisma.$transaction(async (tx) => {
    const order = await lockOrder(tx, { id: found.orderId });
    const payment = await tx.payment.findUniqueOrThrow({ where: { id } });
    const { status, data, message } = work(payment, order);
    await setPaymentStatus(tx, payment, status, { data, event: { type: action, message } });
    await audit(req, {
      action, entity: 'Payment', entityId: payment.transactionRef,
      oldValues: { status: payment.status }, newValues: { status, message },
    }, tx);
  });
  return prisma.payment.findUnique({ where: { id }, omit: { slipFile: true } });
}

export const reviewSlip = (req, id, { approve, reason }) =>
  changePayment(req, id, approve ? 'SLIP_VERIFIED' : 'SLIP_REJECTED', (payment, order) => {
    if (payment.method !== 'BANK_TRANSFER' || payment.status !== 'SLIP_SUBMITTED') {
      throw conflict('This payment has no slip waiting to be checked.', undefined, 'NOTHING_TO_VERIFY');
    }
    const checked = { verifiedById: req.user.id, verifiedAt: new Date() };
    if (!approve) return { status: 'REJECTED', data: { ...checked, rejectionReason: reason }, message: reason };
    return {
      status: order.status === 'CANCELLED' ? 'REFUND_DUE' : 'PAID',
      data: { ...checked, paidAt: new Date() },
      message: 'The bank transfer was verified',
    };
  });

export const collectCash = (req, id) =>
  changePayment(req, id, 'CASH_COLLECTED', (payment, order) => {
    if (payment.method !== 'COD' || payment.status !== 'PENDING_COLLECTION') {
      throw conflict('This payment is not waiting for cash collection.');
    }
    if (!['DISPATCHED', 'DELIVERED'].includes(order.status)) {
      throw badRequest('Cash can be recorded only after the order is dispatched.');
    }
    return {
      status: 'PAID', message: 'Cash was collected on delivery',
      data: { paidAt: new Date(), verifiedById: req.user.id, verifiedAt: new Date() },
    };
  });

export const recordRefund = (req, id, note) =>
  changePayment(req, id, 'REFUND_RECORDED', (payment) => {
    if (payment.status !== 'REFUND_DUE') throw conflict('There is no refund due for this payment.');
    return { status: 'REFUNDED', message: note, data: { refundNote: note, refundedAt: new Date() } };
  });

/** Asks VINT Pay again about a payment that is still open. */
export async function recheckOnlinePayment(req, id) {
  const before = await prisma.payment.findUnique({ where: { id } });
  if (!before) throw notFound('Payment');
  if (before.method !== 'VINT_PAY') throw badRequest('Only online payments can be checked with VINT Pay.');
  const after = await verifyWithGateway(id);
  await audit(req, {
    action: 'GATEWAY_CHECKED', entity: 'Payment', entityId: before.transactionRef,
    oldValues: { status: before.status }, newValues: { status: after.status },
  });
  return { status: after.status, changed: before.status !== after.status };
}

export async function slipFileOf(id) {
  const payment = await prisma.payment.findUnique({ where: { id }, select: { slipFile: true } });
  if (!payment?.slipFile) throw notFound('Payment slip');
  return payment.slipFile;
}
