import { created, ok } from '../../../core/http.js';
import * as catalogue from '../services/catalogue.service.js';
import * as cart from '../services/cart.service.js';
import * as checkout from '../services/checkout.service.js';
import * as orders from '../services/order.service.js';
import * as account from '../services/account.service.js';
import * as site from '../services/site.service.js';

// Catalogue
export async function listProducts(req, res) {
  const result = await catalogue.listProducts(req.valid.query);
  ok(res, result.products, result.meta);
}
export const getProduct = async (req, res) => ok(res, await catalogue.getProductBySlug(req.valid.params.slug));
export const listCategories = async (req, res) => ok(res, await catalogue.listCategories());
export async function listReviews(req, res) {
  const result = await catalogue.listReviews(req.valid.params.slug, req.valid.query);
  ok(res, result.reviews, result.meta);
}

// Website details and contact form
export const siteInfo = async (req, res) => ok(res, await site.siteInfo());
export async function contact(req, res) {
  await site.saveEnquiry(req.valid.body);
  created(res, { message: 'Thank you. We will reply to you soon.' });
}

// Cart
export const getCart = async (req, res) => ok(res, await cart.getCart(req.user.id));
export const addItem = async (req, res) => ok(res, await cart.addItem(req.user.id, req.valid.body));
export const setQuantity = async (req, res) =>
  ok(res, await cart.setQuantity(req.user.id, req.valid.params.productId, req.valid.body.quantity));
export const removeItem = async (req, res) => ok(res, await cart.removeItem(req.user.id, req.valid.params.productId));

// Checkout and orders
export const quote = async (req, res) => ok(res, await checkout.previewTotals(req.user.id, req.valid.body));
export const placeOrder = async (req, res) => created(res, await checkout.placeOrder(req, req.valid.body));
export async function listOrders(req, res) {
  const result = await orders.listMyOrders(req.user.id, req.valid.query);
  ok(res, result.orders, result.meta);
}
export const getOrder = async (req, res) => ok(res, await orders.getMyOrder(req.user.id, req.valid.params.orderNumber));
export const cancelOrder = async (req, res) =>
  ok(res, await orders.cancelMyOrder(req, req.valid.params.orderNumber, req.valid.body.reason));

// Account
export const listAddresses = async (req, res) => ok(res, await account.listAddresses(req.user.id));
export const createAddress = async (req, res) => created(res, await account.saveAddress(req.user.id, null, req.valid.body));
export const updateAddress = async (req, res) =>
  ok(res, await account.saveAddress(req.user.id, req.valid.params.id, req.valid.body));
export const removeAddress = async (req, res) => ok(res, await account.removeAddress(req.user.id, req.valid.params.id));
export const listMyReviews = async (req, res) => ok(res, await account.listMyReviews(req.user.id));
export const saveReview = async (req, res) => ok(res, await account.saveReview(req.user.id, req.valid.body));
export async function deleteReview(req, res) {
  await account.deleteReview(req.user.id, req.valid.params.productId);
  ok(res);
}
