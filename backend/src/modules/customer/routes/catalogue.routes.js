import { Router } from 'express';
import { validate } from '../../../middleware/validate.js';
import * as customer from '../controllers/customer.controller.js';
import { catalogueSchema, pagingSchema, slugParams } from '../validation/customer.validation.js';

// Open to everyone, including guests.
export const catalogueRoutes = Router();

catalogueRoutes.get('/categories', customer.listCategories);
catalogueRoutes.get('/products', validate({ query: catalogueSchema }), customer.listProducts);
catalogueRoutes.get('/products/:slug', validate({ params: slugParams }), customer.getProduct);
catalogueRoutes.get('/products/:slug/reviews', validate({ params: slugParams, query: pagingSchema }), customer.listReviews);
