import { Router } from 'express';
import { idParam, validate } from '../../../middleware/validate.js';
import { requirePermission } from '../../admin/middleware/auth.js';
import * as business from '../controllers/business.controller.js';
import {
  chargesSchema, codeSchema, inventoryExportSchema, inventoryReportSchema, moderateSchema, priceListSchema,
  priceSchema, promotionSchema, reviewListSchema, salesExportSchema, salesReportSchema,
} from '../validation/business.validation.js';

export const businessRoutes = Router();

const reports = requirePermission('reports.view');
const promotions = requirePermission('promotions.manage');
const delivery = requirePermission('delivery.manage');
const reviews = requirePermission('reviews.moderate');

businessRoutes.get('/dashboard', requirePermission('dashboard.view'), business.dashboard);

businessRoutes.get('/reports/sales', reports, validate({ query: salesReportSchema }), business.salesReport);
businessRoutes.get('/reports/sales/export', reports, validate({ query: salesExportSchema }), business.exportSales);
businessRoutes.get('/reports/inventory', reports, validate({ query: inventoryReportSchema }), business.inventoryReport);
businessRoutes.get('/reports/inventory/export', reports, validate({ query: inventoryExportSchema }), business.exportInventory);

// Every page that needs a product list for a filter or a form can use this one.
businessRoutes.get('/prices', requirePermission('promotions.manage', 'reports.view', 'history.import'), validate({ query: priceListSchema }), business.listPrices);
businessRoutes.put('/prices/:id', promotions, validate({ params: idParam, body: priceSchema }), business.changePrice);
businessRoutes.get('/promotions', promotions, business.listPromotions);
businessRoutes.post('/promotions', promotions, validate({ body: promotionSchema }), business.createPromotion);
businessRoutes.put('/promotions/:id', promotions, validate({ params: idParam, body: promotionSchema }), business.updatePromotion);
businessRoutes.get('/discount-codes', promotions, business.listCodes);
businessRoutes.post('/discount-codes', promotions, validate({ body: codeSchema }), business.createCode);
businessRoutes.put('/discount-codes/:id', promotions, validate({ params: idParam, body: codeSchema }), business.updateCode);

businessRoutes.get('/delivery-charges', delivery, business.listCharges);
businessRoutes.put('/delivery-charges', delivery, validate({ body: chargesSchema }), business.saveCharges);

businessRoutes.get('/reviews', reviews, validate({ query: reviewListSchema }), business.listReviews);
businessRoutes.put('/reviews/:id', reviews, validate({ params: idParam, body: moderateSchema }), business.moderateReview);
