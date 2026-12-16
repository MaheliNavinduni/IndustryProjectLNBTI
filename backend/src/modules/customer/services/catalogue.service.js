// The public catalogue. Guests and customers see active products only.
import { prisma } from '../../../core/prisma.js';
import { notFound } from '../../../core/errors.js';
import { pageMeta } from '../../../core/http.js';
import { activePromotions, priceOf } from '../../../core/pricing.js';
import { stockStatus } from '../../inventory/services/level.service.js';

const INCLUDE = { category: true, images: { orderBy: { sortOrder: 'asc' } }, inventory: true };

/** Average stars and number of approved reviews for each product. */
async function ratingsFor(ids) {
  const rows = await prisma.review.groupBy({
    by: ['productId'], where: { productId: { in: ids }, status: 'APPROVED' }, _avg: { rating: true }, _count: true,
  });
  return new Map(rows.map((row) => [row.productId, { average: Math.round(row._avg.rating * 10) / 10, count: row._count }]));
}

/** The shape every storefront page uses. Internal stock details stay private. */
export function toCard(product, promotions, rating) {
  const { listPrice, unitPrice, promotion } = priceOf(product, promotions);
  const available = product.inventory.onHand - product.inventory.reserved;
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    sku: product.sku,
    description: product.description,
    type: product.type,
    volumeMl: product.volumeMl,
    capacityMl: product.capacityMl,
    category: { name: product.category.name, slug: product.category.slug, kind: product.category.kind },
    images: product.images.map(({ url, altText }) => ({ url, altText })),
    listPrice,
    price: unitPrice,
    promotion,
    available: product.isActive ? Math.max(0, available) : 0,
    stockStatus: product.isActive ? stockStatus(available, product.inventory.reorderLevel) : 'OUT_OF_STOCK',
    rating: rating ?? { average: null, count: 0 },
  };
}

const SORTS = {
  featured: (a, b) => b.isFeatured - a.isFeatured || a.name.localeCompare(b.name),
  'price-asc': (a, b) => a.card.price - b.card.price,
  'price-desc': (a, b) => b.card.price - a.card.price,
  name: (a, b) => a.name.localeCompare(b.name),
  newest: (a, b) => b.createdAt - a.createdAt,
};

export async function listProducts({ category, type, minPrice, maxPrice, search, sort, featured, inStock, page, pageSize }) {
  const products = await prisma.product.findMany({
    where: {
      isActive: true,
      isFeatured: featured,
      category: category ? { slug: category } : undefined,
      type: type ? { equals: type, mode: 'insensitive' } : undefined,
      ...(search
        ? { OR: [{ name: { contains: search, mode: 'insensitive' } }, { type: { contains: search, mode: 'insensitive' } }] }
        : {}),
    },
    include: INCLUDE,
  });
  // Promotions change the price a customer pays, so price filters and sorting
  // are done after the promotion is applied.
  const promotions = await activePromotions();
  const matching = products
    .map((product) => ({ ...product, card: toCard(product, promotions) }))
    .filter(({ card }) =>
      (minPrice === undefined || card.price.gte(minPrice)) &&
      (maxPrice === undefined || card.price.lte(maxPrice)) &&
      (!inStock || card.available > 0))
    .sort(SORTS[sort]);

  const shown = matching.slice((page - 1) * pageSize, page * pageSize).map(({ card }) => card);
  const ratings = await ratingsFor(shown.map((card) => card.id));
  return {
    products: shown.map((card) => ({ ...card, rating: ratings.get(card.id) ?? card.rating })),
    meta: pageMeta({ page, pageSize }, matching.length),
  };
}

export async function getProductBySlug(slug) {
  const product = await prisma.product.findFirst({
    where: { slug, isActive: true }, include: { ...INCLUDE, pairedGlass: { include: INCLUDE } },
  });
  if (!product) throw notFound('Product');
  const promotions = await activePromotions();
  const glass = product.pairedGlass?.isActive ? product.pairedGlass : null;
  const ratings = await ratingsFor([product.id, ...(glass ? [glass.id] : [])]);
  return {
    ...toCard(product, promotions, ratings.get(product.id)),
    pairedGlass: glass ? toCard(glass, promotions, ratings.get(glass.id)) : null,
  };
}

/** Categories with the product types that can be used as filters. */
export async function listCategories() {
  const [categories, types] = await Promise.all([
    prisma.category.findMany({
      orderBy: { id: 'asc' }, where: { products: { some: { isActive: true } } },
      select: { id: true, name: true, slug: true, kind: true, description: true },
    }),
    prisma.product.findMany({
      where: { isActive: true, type: { not: null } }, distinct: ['categoryId', 'type'],
      select: { categoryId: true, type: true }, orderBy: { type: 'asc' },
    }),
  ]);
  return categories.map((category) => ({
    ...category, types: types.filter((row) => row.categoryId === category.id).map((row) => row.type),
  }));
}

export async function listReviews(slug, { page, pageSize }) {
  const where = { product: { slug, isActive: true }, status: 'APPROVED' };
  const [total, reviews] = await Promise.all([
    prisma.review.count({ where }),
    prisma.review.findMany({
      where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize,
      select: { id: true, rating: true, comment: true, createdAt: true, user: { select: { name: true } } },
    }),
  ]);
  // Only the first name is shown in public.
  return {
    reviews: reviews.map(({ user, ...review }) => ({ ...review, author: user.name.split(' ')[0] })),
    meta: pageMeta({ page, pageSize }, total),
  };
}
