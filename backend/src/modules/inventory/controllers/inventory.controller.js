import { created, ok } from '../../../core/http.js';
import * as products from '../services/product.service.js';
import * as levels from '../services/level.service.js';
import * as stock from '../services/stock.service.js';
import * as suppliers from '../services/supplier.service.js';

export const dashboard = async (req, res) => ok(res, await levels.inventoryDashboard());

// Products
export async function listProducts(req, res) {
  const result = await products.listProducts(req.valid.query);
  ok(res, result.products, result.meta);
}
export const getProduct = async (req, res) => ok(res, await products.getProduct(req.valid.params.id));
export const createProduct = async (req, res) => created(res, await products.createProduct(req, req.valid.body));
export const updateProduct = async (req, res) =>
  ok(res, await products.updateProduct(req, req.valid.params.id, req.valid.body));
export const setActive = async (req, res) =>
  ok(res, await products.setActive(req, req.valid.params.id, req.valid.body.isActive));
export const addImage = async (req, res) =>
  created(res, await products.addImage(req, req.valid.params.id, req.file, req.valid.body.altText));
export const removeImage = async (req, res) =>
  ok(res, await products.removeImage(req, req.valid.params.id, req.valid.params.imageId));
export const makeMainImage = async (req, res) =>
  ok(res, await products.makeMainImage(req.valid.params.id, req.valid.params.imageId));

export const listCategories = async (req, res) => ok(res, await products.listCategories());
export const createCategory = async (req, res) => created(res, await products.saveCategory(req, null, req.valid.body));
export const updateCategory = async (req, res) =>
  ok(res, await products.saveCategory(req, req.valid.params.id, req.valid.body));

// Stock
export async function listLevels(req, res) {
  const result = await levels.listLevels(req.valid.query);
  ok(res, result.levels, result.meta);
}
export const setReorderLevel = async (req, res) =>
  ok(res, await levels.setReorderLevel(req, req.valid.params.id, req.valid.body.reorderLevel));
export const receiveStock = async (req, res) => created(res, await stock.receiveStock(req, req.valid.body));
export const adjustStock = async (req, res) => created(res, await stock.adjustStock(req, req.valid.body));
export async function listMovements(req, res) {
  const result = await levels.listMovements(req.valid.query);
  ok(res, result.movements, result.meta);
}

// Suppliers
export async function listSuppliers(req, res) {
  const result = await suppliers.listSuppliers(req.valid.query);
  ok(res, result.suppliers, result.meta);
}
export const getSupplier = async (req, res) => ok(res, await suppliers.getSupplier(req.valid.params.id));
export const createSupplier = async (req, res) => created(res, await suppliers.createSupplier(req, req.valid.body));
export const updateSupplier = async (req, res) =>
  ok(res, await suppliers.updateSupplier(req, req.valid.params.id, req.valid.body));
