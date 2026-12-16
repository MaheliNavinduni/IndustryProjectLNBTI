import { Router } from 'express';
import { idParam, validate } from '../../../middleware/validate.js';
import { requirePermission } from '../../admin/middleware/auth.js';
import * as customer from '../controllers/customer.controller.js';
import { addressSchema, productParams, reviewSchema } from '../validation/customer.validation.js';

export const accountRoutes = Router();
const shopper = requirePermission('shop.order');
const reviewer = requirePermission('reviews.write');

accountRoutes.get('/addresses', shopper, customer.listAddresses);
accountRoutes.post('/addresses', shopper, validate({ body: addressSchema }), customer.createAddress);
accountRoutes.put('/addresses/:id', shopper, validate({ params: idParam, body: addressSchema }), customer.updateAddress);
accountRoutes.delete('/addresses/:id', shopper, validate({ params: idParam }), customer.removeAddress);

accountRoutes.get('/reviews', reviewer, customer.listMyReviews);
accountRoutes.put('/reviews', reviewer, validate({ body: reviewSchema }), customer.saveReview);
accountRoutes.delete('/reviews/:productId', reviewer, validate({ params: productParams }), customer.deleteReview);
