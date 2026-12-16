import { prisma } from '../../../core/prisma.js';
import { audit, changes } from '../../../core/audit.js';
import { badRequest, notFound } from '../../../core/errors.js';
import { pageArgs, pageMeta } from '../../../core/http.js';
import { removeFile, saveImage } from '../../../core/uploads.js';
import { stockStatus } from './level.service.js';

const INCLUDE = {
  category: { select: { id: true, name: true, slug: true, kind: true } },
  images: { orderBy: { sortOrder: 'asc' } },
  inventory: true,
  pairedGlass: { select: { id: true, name: true } },
};
const FIELDS = [
  'sku', 'name', 'description', 'type', 'volumeMl', 'capacityMl', 'price', 'categoryId', 'pairedGlassId', 'isFeatured',
];

const withStock = (product) => {
  const { onHand, reserved, reorderLevel } = product.inventory;
  return { ...product, available: onHand - reserved, stockStatus: stockStatus(onHand - reserved, reorderLevel) };
};

export const slugify = (text) =>
  text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';

/** Adds a number when the address is taken: heritage-red, heritage-red-2 ... */
async function freeSlug(name, exceptId) {
  const base = slugify(name);
  for (let n = 1; ; n += 1) {
    const slug = n === 1 ? base : `${base}-${n}`;
    const taken = await prisma.product.findUnique({ where: { slug }, select: { id: true } });
    if (!taken || taken.id === exceptId) return slug;
  }
}

export async function listProducts({ search, categoryId, active, ...paging }) {
  const where = {
    categoryId,
    isActive: active,
    ...(search
      ? { OR: [{ name: { contains: search, mode: 'insensitive' } }, { sku: { contains: search, mode: 'insensitive' } }] }
      : {}),
  };
  const [total, products] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({ where, include: INCLUDE, orderBy: [{ categoryId: 'asc' }, { name: 'asc' }], ...pageArgs(paging) }),
  ]);
  return { products: products.map(withStock), meta: pageMeta(paging, total) };
}

export async function getProduct(id) {
  const product = await prisma.product.findUnique({ where: { id }, include: INCLUDE });
  if (!product) throw notFound('Product');
  return withStock(product);
}

/** Keeps only the details that make sense for the category. */
async function prepare(values, id) {
  const category = await prisma.category.findUnique({ where: { id: values.categoryId } });
  if (!category) throw badRequest('Choose a category.', { categoryId: 'Choose a category.' });
  if (values.pairedGlassId) {
    const glass = await prisma.product.findUnique({ where: { id: values.pairedGlassId }, include: { category: true } });
    if (glass?.category.kind !== 'GLASS' || glass.id === id) {
      throw badRequest('Choose a wine glass to pair with.', { pairedGlassId: 'Choose a wine glass.' });
    }
  }
  const isWine = category.kind === 'WINE';
  return {
    ...values,
    volumeMl: isWine ? values.volumeMl : null,
    capacityMl: category.kind === 'GLASS' ? values.capacityMl : null,
    pairedGlassId: isWine ? values.pairedGlassId : null,
  };
}

export async function createProduct(req, { reorderLevel, ...values }) {
  const data = await prepare(values);
  const slug = await freeSlug(values.name);
  const product = await prisma.$transaction(async (tx) => {
    const created = await tx.product.create({ data: { ...data, slug, inventory: { create: { reorderLevel } } } });
    await audit(req, { action: 'PRODUCT_CREATED', entity: 'Product', entityId: created.id, newValues: { ...data, reorderLevel } }, tx);
    return created;
  });
  return getProduct(product.id);
}

export async function updateProduct(req, id, { reorderLevel, ...values }) {
  const before = await getProduct(id);
  const data = await prepare(values, id);
  const diff = changes(
    { ...before, reorderLevel: before.inventory.reorderLevel }, { ...data, reorderLevel }, [...FIELDS, 'reorderLevel'],
  );
  if (!diff) return before;
  const slug = data.name === before.name ? before.slug : await freeSlug(data.name, id);
  await prisma.$transaction(async (tx) => {
    await tx.product.update({ where: { id }, data: { ...data, slug, inventory: { update: { reorderLevel } } } });
    const priceChanged = 'price' in diff.newValues;
    await audit(req, { action: priceChanged ? 'PRICE_CHANGED' : 'PRODUCT_UPDATED', entity: 'Product', entityId: id, ...diff }, tx);
  });
  return getProduct(id);
}

/** Products are never deleted, because old orders and reports refer to them. */
export async function setActive(req, id, isActive) {
  const before = await getProduct(id);
  if (before.isActive !== isActive) {
    await prisma.$transaction([
      prisma.product.update({ where: { id }, data: { isActive } }),
      audit(req, {
        action: isActive ? 'PRODUCT_ACTIVATED' : 'PRODUCT_DEACTIVATED', entity: 'Product', entityId: id,
        oldValues: { isActive: before.isActive }, newValues: { isActive },
      }),
    ]);
  }
  return getProduct(id);
}

const MAX_IMAGES = 6;

export async function addImage(req, id, file, altText) {
  const product = await getProduct(id);
  if (product.images.length >= MAX_IMAGES) throw badRequest(`A product can have at most ${MAX_IMAGES} images.`);
  const name = await saveImage('products', file);
  const sortOrder = (product.images.at(-1)?.sortOrder ?? -1) + 1;
  await prisma.$transaction([
    prisma.productImage.create({
      data: { productId: id, url: `/uploads/products/${name}`, altText: altText || product.name, sortOrder },
    }),
    audit(req, { action: 'PRODUCT_IMAGE_ADDED', entity: 'Product', entityId: id }),
  ]);
  return getProduct(id);
}

export async function removeImage(req, id, imageId) {
  const image = await prisma.productImage.findFirst({ where: { id: imageId, productId: id } });
  if (!image) throw notFound('Image');
  await prisma.$transaction([
    prisma.productImage.delete({ where: { id: imageId } }),
    audit(req, { action: 'PRODUCT_IMAGE_REMOVED', entity: 'Product', entityId: id }),
  ]);
  if (image.url.startsWith('/uploads/products/')) await removeFile('products', image.url);
  return getProduct(id);
}

/** The first image is the one shown in the catalogue. */
export async function makeMainImage(id, imageId) {
  const product = await getProduct(id);
  if (!product.images.some((image) => image.id === imageId)) throw notFound('Image');
  const ordered = [imageId, ...product.images.map((image) => image.id).filter((other) => other !== imageId)];
  await prisma.$transaction(
    ordered.map((imgId, sortOrder) => prisma.productImage.update({ where: { id: imgId }, data: { sortOrder } })),
  );
  return getProduct(id);
}

// Categories
export const listCategories = () =>
  prisma.category.findMany({ orderBy: { id: 'asc' }, include: { _count: { select: { products: true } } } });

export async function saveCategory(req, id, { name, kind, description }) {
  if (id) {
    const before = await prisma.category.findUnique({ where: { id }, include: { _count: { select: { products: true } } } });
    if (!before) throw notFound('Category');
    if (before.kind !== kind && before._count.products) {
      throw badRequest('The kind cannot change while the category has products.', { kind: 'This category has products.' });
    }
  }
  return prisma.$transaction(async (tx) => {
    const category = id
      ? await tx.category.update({ where: { id }, data: { name, kind, description } })
      : await tx.category.create({ data: { name, kind, description, slug: slugify(name) } });
    await audit(req, {
      action: id ? 'CATEGORY_UPDATED' : 'CATEGORY_CREATED', entity: 'Category', entityId: category.id, newValues: { name, kind, description },
    }, tx);
    return category;
  });
}
