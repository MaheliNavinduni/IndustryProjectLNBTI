import { Router } from 'express';
import { idParam, validate } from '../../../middleware/validate.js';
import { requirePermission } from '../../admin/middleware/auth.js';
import * as sales from '../controllers/sales.controller.js';
import {
  advanceSchema, deliverySchema, enquiryListSchema, handledSchema, orderListSchema, orderParams,
  paymentListSchema, reasonSchema, refundSchema, slipReviewSchema,
} from '../validation/sales.validation.js';

export const salesRoutes = Router();

const viewOrders = requirePermission('orders.view');
const manageOrders = requirePermission('orders.manage');
const viewPayments = requirePermission('payments.view');
const verifyPayments = requirePermission('payments.verify');
const deliveries = requirePermission('deliveries.manage');
const enquiries = requirePermission('enquiries.view');

salesRoutes.get('/dashboard', viewOrders, sales.dashboard);

salesRoutes.get('/orders', viewOrders, validate({ query: orderListSchema }), sales.listOrders);
salesRoutes.get('/orders/:orderNumber', viewOrders, validate({ params: orderParams }), sales.getOrder);
salesRoutes.put('/orders/:orderNumber/status', manageOrders, validate({ params: orderParams, body: advanceSchema }), sales.advance);
salesRoutes.post('/orders/:orderNumber/cancel', manageOrders, validate({ params: orderParams, body: reasonSchema }), sales.cancel);
salesRoutes.post('/orders/:orderNumber/return', manageOrders, validate({ params: orderParams, body: reasonSchema }), sales.returnOrder);
salesRoutes.put('/orders/:orderNumber/delivery', deliveries, validate({ params: orderParams, body: deliverySchema }), sales.updateDelivery);
salesRoutes.get('/orders/:orderNumber/invoice', viewOrders, validate({ params: orderParams }), sales.invoice);
salesRoutes.get('/orders/:orderNumber/packing-slip', viewOrders, validate({ params: orderParams }), sales.packingSlip);

salesRoutes.get('/payments', viewPayments, validate({ query: paymentListSchema }), sales.listPayments);
salesRoutes.get('/payments/:id/slip', viewPayments, validate({ params: idParam }), sales.viewSlip);
salesRoutes.post('/payments/:id/review', verifyPayments, validate({ params: idParam, body: slipReviewSchema }), sales.reviewSlip);
salesRoutes.post('/payments/:id/collect', verifyPayments, validate({ params: idParam }), sales.collectCash);
salesRoutes.post('/payments/:id/refund', verifyPayments, validate({ params: idParam, body: refundSchema }), sales.recordRefund);
salesRoutes.post('/payments/:id/recheck', verifyPayments, validate({ params: idParam }), sales.recheck);

salesRoutes.get('/enquiries', enquiries, validate({ query: enquiryListSchema }), sales.listEnquiries);
salesRoutes.put('/enquiries/:id', enquiries, validate({ params: idParam, body: handledSchema }), sales.setHandled);
