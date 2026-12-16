import { ok, sendFile } from '../../../core/http.js';
import { sendPrivateFile } from '../../../core/uploads.js';
import * as orders from '../services/order.service.js';
import * as payments from '../services/payment-review.service.js';
import * as documents from '../services/document.service.js';
import * as enquiries from '../services/enquiry.service.js';
import { salesDashboard } from '../services/dashboard.service.js';

export const dashboard = async (req, res) => ok(res, await salesDashboard());

// Orders
export async function listOrders(req, res) {
  const result = await orders.listOrders(req.valid.query);
  ok(res, result.orders, result.meta);
}
export const getOrder = async (req, res) => ok(res, await orders.getOrder(req.valid.params.orderNumber));
export const advance = async (req, res) =>
  ok(res, await orders.advanceOrder(req, req.valid.params.orderNumber, req.valid.body));
export async function cancel(req, res) {
  const { orderNumber } = req.valid.params;
  await orders.cancelOrder(req, { orderNumber }, { reason: req.valid.body.reason });
  ok(res, await orders.getOrder(orderNumber));
}
export const returnOrder = async (req, res) =>
  ok(res, await orders.returnOrder(req, req.valid.params.orderNumber, req.valid.body.reason));
export const updateDelivery = async (req, res) =>
  ok(res, await orders.updateDelivery(req, req.valid.params.orderNumber, req.valid.body));

const pdf = (make, prefix) => async (req, res) => {
  const { orderNumber } = req.valid.params;
  sendFile(res, {
    buffer: await make(orderNumber), fileName: `${prefix}-${orderNumber}.pdf`, type: 'application/pdf', inline: true,
  });
};
export const invoice = pdf(documents.invoicePdf, 'invoice');
export const packingSlip = pdf(documents.packingSlipPdf, 'packing-slip');

// Payments
export async function listPayments(req, res) {
  const result = await payments.listPayments(req.valid.query);
  ok(res, result.payments, result.meta);
}
export const viewSlip = async (req, res, next) =>
  sendPrivateFile(res, next, 'slips', await payments.slipFileOf(req.valid.params.id));
export const reviewSlip = async (req, res) => ok(res, await payments.reviewSlip(req, req.valid.params.id, req.valid.body));
export const collectCash = async (req, res) => ok(res, await payments.collectCash(req, req.valid.params.id));
export const recordRefund = async (req, res) =>
  ok(res, await payments.recordRefund(req, req.valid.params.id, req.valid.body.note));
export const recheck = async (req, res) => ok(res, await payments.recheckOnlinePayment(req, req.valid.params.id));

// Enquiries
export async function listEnquiries(req, res) {
  const result = await enquiries.listEnquiries(req.valid.query);
  ok(res, result.enquiries, result.meta);
}
export const setHandled = async (req, res) =>
  ok(res, await enquiries.setHandled(req, req.valid.params.id, req.valid.body.handled));
