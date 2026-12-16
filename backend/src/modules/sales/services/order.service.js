import { prisma } from '../../../core/prisma.js';
import { audit } from '../../../core/audit.js';
import { dayRange } from '../../../core/dates.js';
import { conflict, notFound } from '../../../core/errors.js';
import { pageArgs, pageMeta } from '../../../core/http.js';
import { deductReserved, releaseReserved, returnToStock } from '../../inventory/services/stock.service.js';
import { closeUnpaid, lockOrder, setPaymentStatus } from '../../payments/services/payment.service.js';
import { checkTransition, nextStatuses } from './transitions.js';
import { sendOrderEmail } from './notification.service.js';

export async function listOrders({ status, paymentMethod, paymentStatus, from, to, search, ...paging }) {
  const where = {
    status: status?.length ? { in: status } : undefined,
    paymentMethod: paymentMethod || undefined,
    paymentStatus: paymentStatus?.length ? { in: paymentStatus } : undefined,
    createdAt: dayRange(from, to),
    ...(search
      ? { OR: [
          { orderNumber: { contains: search, mode: 'insensitive' } },
          { recipientName: { contains: search, mode: 'insensitive' } },
          { user: { name: { contains: search, mode: 'insensitive' } } },
        ] }
      : {}),
  };
  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { id: 'desc' },
      include: { user: { select: { name: true, email: true } }, delivery: true, _count: { select: { items: true } } },
      ...pageArgs(paging),
    }),
  ]);
  return { orders, meta: pageMeta(paging, total) };
}

export async function getOrder(orderNumber) {
  const order = await prisma.order.findUnique({
    where: { orderNumber },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      items: { include: { product: { select: { images: { take: 1, orderBy: { sortOrder: 'asc' } } } } } },
      delivery: true,
      discountCode: { select: { code: true } },
      history: { orderBy: { id: 'asc' }, include: { user: { select: { name: true } } } },
      payments: {
        orderBy: { id: 'desc' },
        include: {
          verifiedBy: { select: { name: true } },
          events: { orderBy: { id: 'desc' }, select: { id: true, type: true, callbackStatus: true, message: true, createdAt: true } },
          gatewayTransaction: { select: { id: true, status: true, resultCode: true, resultMessage: true, completedAt: true } },
        },
      },
    },
  });
  if (!order) throw notFound('Order');
  return {
    ...order,
    // The page only needs to know that a slip exists. It is opened through a
    // separate route that checks permissions.
    payments: order.payments.map(({ slipFile, ...payment }) => ({ ...payment, hasSlip: Boolean(slipFile) })),
    nextStatuses: nextStatuses(order.status),
  };
}

const itemsOf = (order) => order.items.map(({ productId, quantity }) => ({ productId, quantity }));

/** Saves the new status with its history and audit entries. */
async function saveStatus(tx, req, order, toStatus, note, data = {}) {
  await tx.order.update({ where: { id: order.id }, data: { status: toStatus, ...data } });
  await tx.orderStatusHistory.create({
    data: { orderId: order.id, fromStatus: order.status, toStatus, note, userId: req.user.id },
  });
  await audit(req, {
    action: 'ORDER_STATUS_CHANGED', entity: 'Order', entityId: order.orderNumber,
    oldValues: { status: order.status }, newValues: { status: toStatus, note },
  }, tx);
}

/** Confirmed, Packed, Dispatched and Delivered. */
export async function advanceOrder(req, orderNumber, { status, courierName, trackingNumber, note }) {
  await prisma.$transaction(async (tx) => {
    const order = await lockOrder(tx, { orderNumber });
    checkTransition(order, status);
    if (status === 'CONFIRMED') {
      await deductReserved(tx, itemsOf(order), { orderId: order.id, userId: req.user.id });
    }
    if (status === 'DISPATCHED') {
      await tx.delivery.create({ data: { orderId: order.id, courierName, trackingNumber, note } });
    }
    if (status === 'DELIVERED') {
      await tx.delivery.update({ where: { orderId: order.id }, data: { deliveredAt: new Date() } });
    }
    await saveStatus(tx, req, order, status, note, status === 'CONFIRMED' ? { confirmedAt: new Date() } : {});
  });
  sendOrderEmail(orderNumber, status);
  return getOrder(orderNumber);
}

/**
 * Cancels an order and gives the stock back. Customers use it too, but they
 * may cancel only before the order is confirmed (onlyPending).
 */
export async function cancelOrder(req, where, { reason, onlyPending = false }) {
  const orderNumber = await prisma.$transaction(async (tx) => {
    const order = await lockOrder(tx, where);
    if (onlyPending && order.status !== 'PENDING') {
      throw conflict('This order is already confirmed. Please contact us to cancel it.', undefined, 'CANNOT_CANCEL');
    }
    checkTransition(order, 'CANCELLED');
    const context = { orderId: order.id, userId: req.user.id };
    if (order.status === 'PENDING') await releaseReserved(tx, itemsOf(order), context);
    else await returnToStock(tx, itemsOf(order), { ...context, note: 'Order cancelled after confirmation' });
    await settlePayment(tx, order.payments[0], 'The order was cancelled');
    await saveStatus(tx, req, order, 'CANCELLED', reason, { cancelReason: reason });
    return order.orderNumber;
  });
  sendOrderEmail(orderNumber, 'CANCELLED');
  return orderNumber;
}

/** Records goods that came back and puts them into stock again. */
export async function returnOrder(req, orderNumber, reason) {
  await prisma.$transaction(async (tx) => {
    const order = await lockOrder(tx, { orderNumber });
    checkTransition(order, 'RETURNED');
    await returnToStock(tx, itemsOf(order), { orderId: order.id, userId: req.user.id, note: 'Customer return' });
    await settlePayment(tx, order.payments[0], 'The order was returned');
    await saveStatus(tx, req, order, 'RETURNED', reason, { returnReason: reason });
  });
  sendOrderEmail(orderNumber, 'RETURNED');
  return getOrder(orderNumber);
}

/**
 * Decides what happens to the payment of a cancelled or returned order.
 * A slip or online payment that is still being checked is left open: if the
 * money turns out to have arrived, it becomes a refund.
 */
async function settlePayment(tx, payment, message) {
  if (payment.status === 'PAID') {
    await setPaymentStatus(tx, payment, 'REFUND_DUE', { event: { message: `${message}. The payment must be refunded.` } });
  } else if (['PENDING_COLLECTION', 'AWAITING_SLIP', 'REJECTED', 'INITIATED'].includes(payment.status)) {
    await closeUnpaid(tx, payment, message);
  }
}

export async function updateDelivery(req, orderNumber, { courierName, trackingNumber, note }) {
  await prisma.$transaction(async (tx) => {
    const order = await lockOrder(tx, { orderNumber });
    if (!order.delivery) throw conflict('Courier details can be changed only after the order is dispatched.');
    await tx.delivery.update({ where: { orderId: order.id }, data: { courierName, trackingNumber, note } });
    await audit(req, {
      action: 'DELIVERY_UPDATED', entity: 'Order', entityId: orderNumber,
      oldValues: { courierName: order.delivery.courierName, trackingNumber: order.delivery.trackingNumber },
      newValues: { courierName, trackingNumber },
    }, tx);
  });
  return getOrder(orderNumber);
}
