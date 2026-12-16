import { created, ok, sendFile } from '../../../core/http.js';
import * as reports from '../services/report.service.js';
import * as exporter from '../services/export.service.js';
import * as promotions from '../services/promotion.service.js';
import * as delivery from '../services/delivery.service.js';
import * as reviews from '../services/review.service.js';
import { businessDashboard } from '../services/dashboard.service.js';

export const dashboard = async (req, res) => ok(res, await businessDashboard());

// Reports
export const salesReport = async (req, res) => ok(res, await reports.salesReport(req.valid.query));
export const inventoryReport = async (req, res) => ok(res, await reports.inventoryReport(req.valid.query));
export async function exportSales(req, res) {
  const { format, ...filters } = req.valid.query;
  sendFile(res, await exporter.exportSales(await reports.salesReport(filters), format));
}
export async function exportInventory(req, res) {
  const { format, ...filters } = req.valid.query;
  sendFile(res, await exporter.exportInventory(await reports.inventoryReport(filters), format));
}

// Prices, promotions and discount codes
export async function listPrices(req, res) {
  const result = await promotions.listPrices(req.valid.query);
  ok(res, result.prices, result.meta);
}
export const changePrice = async (req, res) =>
  ok(res, await promotions.changePrice(req, req.valid.params.id, req.valid.body.price));
export const listPromotions = async (req, res) => ok(res, await promotions.listPromotions());
export const createPromotion = async (req, res) => created(res, await promotions.savePromotion(req, null, req.valid.body));
export const updatePromotion = async (req, res) =>
  ok(res, await promotions.savePromotion(req, req.valid.params.id, req.valid.body));
export const listCodes = async (req, res) => ok(res, await promotions.listCodes());
export const createCode = async (req, res) => created(res, await promotions.saveCode(req, null, req.valid.body));
export const updateCode = async (req, res) => ok(res, await promotions.saveCode(req, req.valid.params.id, req.valid.body));

// Delivery charges
export const listCharges = async (req, res) => ok(res, await delivery.listCharges());
export const saveCharges = async (req, res) => ok(res, await delivery.saveCharges(req, req.valid.body.charges));

// Reviews
export async function listReviews(req, res) {
  const result = await reviews.listReviews(req.valid.query);
  ok(res, result.reviews, result.meta);
}
export const moderateReview = async (req, res) =>
  ok(res, await reviews.moderateReview(req, req.valid.params.id, req.valid.body.status));
