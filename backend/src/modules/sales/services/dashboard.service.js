import { prisma } from '../../../core/prisma.js';
import { startOfDay, toDay } from '../../../core/dates.js';

const NOT_PAID_YET = ['AWAITING_SLIP', 'REJECTED', 'INITIATED', 'PENDING', 'FAILED', 'CANCELLED', 'TIMED_OUT'];

export async function salesDashboard() {
  const open = { status: 'PENDING' };
  const readyToConfirm = {
    ...open, OR: [{ paymentMethod: 'COD' }, { paymentStatus: 'PAID' }],
  };
  const [
    newOrders, pendingPayment, slipsToCheck, toConfirm, toPack, readyToDispatch, onTheWay,
    onlineProblems, refundsDue, ordersToday, enquiries, recent,
  ] = await Promise.all([
    prisma.order.count({ where: open }),
    prisma.order.count({ where: { ...open, paymentStatus: { in: NOT_PAID_YET } } }),
    prisma.payment.count({ where: { status: 'SLIP_SUBMITTED' } }),
    prisma.order.count({ where: readyToConfirm }),
    prisma.order.count({ where: { status: 'CONFIRMED' } }),
    prisma.order.count({ where: { status: 'PACKED' } }),
    prisma.order.count({ where: { status: 'DISPATCHED' } }),
    prisma.order.count({ where: { ...open, paymentMethod: 'VINT_PAY', paymentStatus: { in: ['PENDING', 'FAILED', 'TIMED_OUT'] } } }),
    prisma.payment.count({ where: { status: 'REFUND_DUE' } }),
    prisma.order.count({ where: { createdAt: { gte: startOfDay(toDay()) } } }),
    prisma.contactMessage.count({ where: { handledAt: null } }),
    prisma.order.findMany({ take: 8, orderBy: { id: 'desc' }, include: { user: { select: { name: true } } } }),
  ]);
  return {
    counts: {
      newOrders, pendingPayment, slipsToCheck, toConfirm, toPack, readyToDispatch, onTheWay,
      onlineProblems, refundsDue, ordersToday, enquiries,
    },
    recent,
  };
}
