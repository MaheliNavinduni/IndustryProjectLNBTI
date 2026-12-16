import { z } from 'zod';
import { day, emptyToUndefined, flag, optionalText, paging, text } from '../../../middleware/validate.js';

const ORDER_STATUS = ['PENDING', 'CONFIRMED', 'PACKED', 'DISPATCHED', 'DELIVERED', 'CANCELLED', 'RETURNED'];
const PAYMENT_STATUS = [
  'PENDING_COLLECTION', 'AWAITING_SLIP', 'SLIP_SUBMITTED', 'REJECTED', 'INITIATED', 'PENDING', 'PAID',
  'FAILED', 'CANCELLED', 'TIMED_OUT', 'REFUND_DUE', 'REFUNDED',
];

// ?status=PACKED,DISPATCHED selects several values at once.
const listOf = (values) =>
  emptyToUndefined(z.string().transform((value) => value.split(',')).pipe(z.array(z.enum(values))).optional());

const common = {
  ...paging,
  from: emptyToUndefined(day.optional()),
  to: emptyToUndefined(day.optional()),
  search: emptyToUndefined(z.string().trim().max(100).optional()),
};
const method = emptyToUndefined(z.enum(['COD', 'BANK_TRANSFER', 'VINT_PAY']).optional());

export const orderListSchema = z.object({
  ...common, status: listOf(ORDER_STATUS), paymentMethod: method, paymentStatus: listOf(PAYMENT_STATUS),
});
export const paymentListSchema = z.object({ ...common, method, status: listOf(PAYMENT_STATUS) });
export const enquiryListSchema = z.object({ ...paging, handled: emptyToUndefined(flag.optional()) });

export const orderParams = z.object({ orderNumber: z.string().max(30) });

const courier = { courierName: text(80, 'Courier name'), trackingNumber: text(80, 'Tracking number') };
export const deliverySchema = z.object({ ...courier, note: optionalText(300) });

export const advanceSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal(['CONFIRMED', 'PACKED', 'DELIVERED']), note: optionalText(300) }),
  z.object({ status: z.literal('DISPATCHED'), ...courier, note: optionalText(300) }),
], { error: 'Choose the next status.' });

export const reasonSchema = z.object({ reason: text(300, 'Reason') });

export const slipReviewSchema = z
  .object({ approve: z.boolean(), reason: optionalText(300) })
  .refine((value) => value.approve || value.reason, { path: ['reason'], message: 'Enter the reason for rejecting the slip.' });

export const refundSchema = z.object({ note: text(300, 'Refund details') });
export const handledSchema = z.object({ handled: z.boolean() });
