import { Router } from 'express';
import { emailLimit } from '../../../middleware/rateLimit.js';
import { validate } from '../../../middleware/validate.js';
import { requirePermission } from '../../admin/middleware/auth.js';
import * as customer from '../controllers/customer.controller.js';
import {
  addItemSchema, cancelSchema, contactSchema, orderParams, pagingSchema, placeOrderSchema, productParams,
  quantitySchema, quoteSchema,
} from '../validation/customer.validation.js';

export const shopRoutes = Router();
const shopper = requirePermission('shop.order');

shopRoutes.get('/site', customer.siteInfo);
shopRoutes.post('/contact', emailLimit, validate({ body: contactSchema }), customer.contact);

shopRoutes.get('/cart', shopper, customer.getCart);
shopRoutes.post('/cart/items', shopper, validate({ body: addItemSchema }), customer.addItem);
shopRoutes.put('/cart/items/:productId', shopper, validate({ params: productParams, body: quantitySchema }), customer.setQuantity);
shopRoutes.delete('/cart/items/:productId', shopper, validate({ params: productParams }), customer.removeItem);

shopRoutes.post('/checkout/quote', shopper, validate({ body: quoteSchema }), customer.quote);
shopRoutes.post('/orders', shopper, validate({ body: placeOrderSchema }), customer.placeOrder);
shopRoutes.get('/orders', shopper, validate({ query: pagingSchema }), customer.listOrders);
shopRoutes.get('/orders/:orderNumber', shopper, validate({ params: orderParams }), customer.getOrder);
shopRoutes.post('/orders/:orderNumber/cancel', shopper, validate({ params: orderParams, body: cancelSchema }), customer.cancelOrder);
