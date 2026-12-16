// Product prices, time-limited promotions and discount codes.
import { prisma } from '../../../core/prisma.js';
import { audit } from '../../../core/audit.js';
import { endOfDay, startOfDay } from '../../../core/dates.js';
import { badRequest, notFound } from '../../../core/errors.js';
import { pageArgs, pageMeta } from '../../../core/http.js';
import { activePromotions, priceOf } from '../../../core/pricing.js';

export async function listPrices({ search, ...paging }) {
  const where = {
    isActive: true,
    ...(search ? { OR: [{ name: { contains: search, mode: 'insensitive' } }, { sku: { contains: search, mode: 'insensitive' } }] } : {}),
  };
  const [total, products, promotions] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where, orderBy: [{ categoryId: 'asc' }, { name: 'asc' }], include: { category: { select: { name: true } } }, ...pageArgs(paging),
    }),
    activePromotions(),
  ]);
  return {
    prices: products.map((product) => ({
      id: product.id, name: product.name, sku: product.sku, category: product.category.name, price: product.price,
      currentPrice: priceOf(product, promotions).unitPrice, promotion: priceOf(product, promotions).promotion,
    })),
    meta: pageMeta(paging, total),
  };
}

export async function changePrice(req, id, price) {
  const before = await prisma.product.findUnique({ where: { id } });
  if (!before) throw notFound('Product');
  if (before.price.equals(price)) return before;
  return prisma.$transaction(async (tx) => {
    const product = await tx.product.update({ where: { id }, data: { price } });
    await audit(req, {
      action: 'PRICE_CHANGED', entity: 'Product', entityId: id, oldValues: { price: before.price }, newValues: { price: product.price },
    }, tx);
    return product;
  });
}

/** RUNNING, SCHEDULED, ENDED or OFF, for display in the tables. */
const stateOf = ({ isActive, startsAt, endsAt }, now = new Date()) =>
  !isActive ? 'OFF' : endsAt <= now ? 'ENDED' : startsAt > now ? 'SCHEDULED' : 'RUNNING';

// The form works with whole days. The last day is included.
const period = ({ startDay, endDay }) => ({ startsAt: startOfDay(startDay), endsAt: endOfDay(endDay) });

export async function listPromotions() {
  const promotions = await prisma.promotion.findMany({
    orderBy: { id: 'desc' }, include: { product: { select: { name: true } }, category: { select: { name: true } } },
  });
  return promotions.map((promotion) => ({ ...promotion, state: stateOf(promotion) }));
}

export async function savePromotion(req, id, { startDay, endDay, scope, productId, categoryId, ...values }) {
  const data = {
    ...values,
    ...period({ startDay, endDay }),
    productId: scope === 'PRODUCT' ? productId : null,
    categoryId: scope === 'CATEGORY' ? categoryId : null,
  };
  if (data.productId && !(await prisma.product.findUnique({ where: { id: data.productId } }))) {
    throw badRequest('Choose a product.', { productId: 'Choose a product.' });
  }
  return prisma.$transaction(async (tx) => {
    const before = id ? await tx.promotion.findUniqueOrThrow({ where: { id } }) : null;
    const promotion = id ? await tx.promotion.update({ where: { id }, data }) : await tx.promotion.create({ data });
    await audit(req, {
      action: id ? 'PROMOTION_UPDATED' : 'PROMOTION_CREATED', entity: 'Promotion', entityId: promotion.id, oldValues: before, newValues: data,
    }, tx);
    return promotion;
  });
}

export async function listCodes() {
  const codes = await prisma.discountCode.findMany({
    orderBy: { id: 'desc' }, include: { _count: { select: { orders: { where: { status: { not: 'CANCELLED' } } } } } },
  });
  return codes.map(({ _count, ...code }) => ({ ...code, timesUsed: _count.orders, state: stateOf(code) }));
}

export async function saveCode(req, id, { startDay, endDay, ...values }) {
  const data = { ...values, ...period({ startDay, endDay }) };
  return prisma.$transaction(async (tx) => {
    const before = id ? await tx.discountCode.findUniqueOrThrow({ where: { id } }) : null;
    const code = id ? await tx.discountCode.update({ where: { id }, data }) : await tx.discountCode.create({ data });
    await audit(req, {
      action: id ? 'DISCOUNT_CODE_UPDATED' : 'DISCOUNT_CODE_CREATED', entity: 'DiscountCode', entityId: code.code, oldValues: before, newValues: data,
    }, tx);
    return code;
  });
}
