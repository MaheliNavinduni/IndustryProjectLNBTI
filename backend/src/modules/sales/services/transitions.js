// The stages an order moves through:
//   PENDING -> CONFIRMED -> PACKED -> DISPATCHED -> DELIVERED
import { conflict } from '../../../core/errors.js';

const NEXT = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PACKED', 'CANCELLED'],
  PACKED: ['DISPATCHED', 'CANCELLED'],
  DISPATCHED: ['DELIVERED', 'RETURNED'],
  DELIVERED: ['RETURNED'],
  CANCELLED: [],
  RETURNED: [],
};

export const nextStatuses = (status) => NEXT[status];

export function checkTransition(order, to) {
  if (!NEXT[order.status].includes(to)) {
    throw conflict(`An order that is ${order.status.toLowerCase()} cannot become ${to.toLowerCase()}.`, undefined, 'INVALID_STATUS_CHANGE');
  }
  // Cash on delivery is collected later. Every other method is paid first.
  if (to === 'CONFIRMED' && order.paymentMethod !== 'COD' && order.paymentStatus !== 'PAID') {
    throw conflict(
      order.paymentMethod === 'VINT_PAY'
        ? 'This order cannot be confirmed until VINT Pay confirms the payment.'
        : 'Check and verify the payment slip before confirming this order.',
      undefined, 'PAYMENT_REQUIRED',
    );
  }
}
