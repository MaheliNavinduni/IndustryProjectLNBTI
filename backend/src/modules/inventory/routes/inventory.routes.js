import { Router } from 'express';
import { receiveFile } from '../../../core/uploads.js';
import { uploadLimit } from '../../../middleware/rateLimit.js';
import { idParam, validate } from '../../../middleware/validate.js';
import { requirePermission } from '../../admin/middleware/auth.js';
import * as inventory from '../controllers/inventory.controller.js';
import {
  activeSchema, adjustmentSchema, categorySchema, imageParams, imageSchema, levelListSchema, movementListSchema,
  productListSchema, productSchema, receiptSchema, reorderSchema, supplierListSchema, supplierSchema,
} from '../validation/inventory.validation.js';

export const inventoryRoutes = Router();

const products = requirePermission('products.manage');
const viewStock = requirePermission('stock.view');
const manageStock = requirePermission('stock.manage');
const suppliers = requirePermission('suppliers.manage');

inventoryRoutes.get('/dashboard', viewStock, inventory.dashboard);

inventoryRoutes.get('/products', requirePermission('products.manage', 'stock.view'), validate({ query: productListSchema }), inventory.listProducts);
inventoryRoutes.post('/products', products, validate({ body: productSchema }), inventory.createProduct);
inventoryRoutes.get('/products/:id', products, validate({ params: idParam }), inventory.getProduct);
inventoryRoutes.put('/products/:id', products, validate({ params: idParam, body: productSchema }), inventory.updateProduct);
inventoryRoutes.put('/products/:id/status', products, validate({ params: idParam, body: activeSchema }), inventory.setActive);
inventoryRoutes.post('/products/:id/images', products, uploadLimit, receiveFile('image'), validate({ params: idParam, body: imageSchema }), inventory.addImage);
inventoryRoutes.delete('/products/:id/images/:imageId', products, validate({ params: imageParams }), inventory.removeImage);
inventoryRoutes.put('/products/:id/images/:imageId/main', products, validate({ params: imageParams }), inventory.makeMainImage);

inventoryRoutes.get('/categories', requirePermission('products.manage', 'stock.view', 'reports.view', 'promotions.manage'), inventory.listCategories);
inventoryRoutes.post('/categories', products, validate({ body: categorySchema }), inventory.createCategory);
inventoryRoutes.put('/categories/:id', products, validate({ params: idParam, body: categorySchema }), inventory.updateCategory);

inventoryRoutes.get('/stock', viewStock, validate({ query: levelListSchema }), inventory.listLevels);
inventoryRoutes.put('/stock/:id/reorder-level', manageStock, validate({ params: idParam, body: reorderSchema }), inventory.setReorderLevel);
inventoryRoutes.post('/receipts', manageStock, validate({ body: receiptSchema }), inventory.receiveStock);
inventoryRoutes.post('/adjustments', manageStock, validate({ body: adjustmentSchema }), inventory.adjustStock);
inventoryRoutes.get('/movements', viewStock, validate({ query: movementListSchema }), inventory.listMovements);

inventoryRoutes.get('/suppliers', requirePermission('suppliers.manage', 'stock.manage'), validate({ query: supplierListSchema }), inventory.listSuppliers);
inventoryRoutes.post('/suppliers', suppliers, validate({ body: supplierSchema }), inventory.createSupplier);
inventoryRoutes.get('/suppliers/:id', suppliers, validate({ params: idParam }), inventory.getSupplier);
inventoryRoutes.put('/suppliers/:id', suppliers, validate({ params: idParam, body: supplierSchema }), inventory.updateSupplier);
