// The words and colours of every status, in one place.
// tone: neutral | info | warning | success | danger
export const ORDER_STATUS = {
  PENDING: { label: 'Pending', tone: 'warning' },
  CONFIRMED: { label: 'Confirmed', tone: 'info' },
  PACKED: { label: 'Packed', tone: 'info' },
  DISPATCHED: { label: 'Dispatched', tone: 'info' },
  DELIVERED: { label: 'Delivered', tone: 'success' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
  RETURNED: { label: 'Returned', tone: 'neutral' },
};

export const PAYMENT_STATUS = {
  PENDING_COLLECTION: { label: 'Pay on delivery', tone: 'warning' },
  AWAITING_SLIP: { label: 'Waiting for slip', tone: 'warning' },
  SLIP_SUBMITTED: { label: 'Slip to check', tone: 'info' },
  REJECTED: { label: 'Slip rejected', tone: 'danger' },
  INITIATED: { label: 'Payment started', tone: 'warning' },
  PENDING: { label: 'Processing', tone: 'warning' },
  PAID: { label: 'Paid', tone: 'success' },
  FAILED: { label: 'Failed', tone: 'danger' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
  TIMED_OUT: { label: 'Timed out', tone: 'danger' },
  REFUND_DUE: { label: 'Refund due', tone: 'danger' },
  REFUNDED: { label: 'Refunded', tone: 'neutral' },
};

export const PAYMENT_METHOD = {
  COD: { label: 'Cash on delivery', tone: 'neutral' },
  BANK_TRANSFER: { label: 'Bank transfer', tone: 'neutral' },
  VINT_PAY: { label: 'VINT Pay (sandbox)', tone: 'neutral' },
};

export const STOCK_STATUS = {
  IN_STOCK: { label: 'In stock', tone: 'success' },
  LOW_STOCK: { label: 'Low stock', tone: 'warning' },
  OUT_OF_STOCK: { label: 'Out of stock', tone: 'danger' },
};

export const optionsOf = (map) => Object.entries(map).map(([value, { label }]) => ({ value, label }));
