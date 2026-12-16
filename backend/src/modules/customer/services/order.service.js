// A customer's own orders. Every query includes the user id, so nobody can
// open another customer's order by changing the number in the address bar.
import { prisma } from '../../../core/prisma.js';
import { notFound } from '../../../core/errors.js';
import { pageArgs, pageMeta } from '../../../core/http.js';
import { getSettings } from '../../../core/settings.js';
import { bankDetails } from '../../payments/services/payment.service.js';
import { cancelOrder } from '../../sales/services/order.service.js';

const image = { select: { slug: true, isActive: true, images: { take: 1, orderBy: { sortOrder: 'asc' }, select: { url: true, altText: true } } } };

export async function listMyOrders(userId, paging) {
  const where = { userId };
  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where, orderBy: { id: 'desc' }, ...pageArgs(paging),
      select: {
        orderNumber: true, status: true, paymentMethod: true, paymentStatus: true, totalAmount: true, createdAt: true,
        items: { select: { productName: true, quantity: true, product: image } },
      },
    }),
  ]);
  return { orders, meta: pageMeta(paging, total) };
}

export async function getMyOrder(userId, orderNumber) {
  const order = await prisma.order.findFirst({
    where: { orderNumber, userId },
    omit: { id: true, userId: true, discountCodeId: true, ageConfirmedAt: true },
    include: {
      items: { include: { product: image } },
      delivery: { select: { courierName: true, trackingNumber: true, dispatchedAt: true, deliveredAt: true } },
      discountCode: { select: { code: true } },
      history: { orderBy: { id: 'asc' }, select: { id: true, toStatus: true, createdAt: true } },
      payments: {
        orderBy: { id: 'desc' },
        select: {
          transactionRef: true, method: true, status: true, amount: true, rejectionReason: true, failureReason: true,
          slipUploadedAt: true, paidAt: true, refundedAt: true, createdAt: true,
        },
      },
    },
  });
  if (!order) throw notFound('Order');
  const open = order.status === 'PENDING';
  const [payment] = order.payments;
  return {
    ...order,
    canCancel: open,
    canUploadSlip: open && payment.method === 'BANK_TRANSFER' && ['AWAITING_SLIP', 'REJECTED', 'SLIP_SUBMITTED'].includes(payment.status),
    canPayAgain: open && !['PAID', 'PENDING', 'SLIP_SUBMITTED'].includes(payment.status),
    bank: open && payment.method === 'BANK_TRANSFER' ? bankDetails(await getSettings('bank.')) : null,
  };
}

export async function cancelMyOrder(req, orderNumber, reason) {
  await cancelOrder(req, { orderNumber, userId: req.user.id }, {
    reason: reason || 'Cancelled by the customer', onlyPending: true,
  });
  return getMyOrder(req.user.id, orderNumber);
}
