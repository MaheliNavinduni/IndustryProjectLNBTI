// The only place where prices, promotions and discounts are calculated.
// The catalogue, cart and checkout all use it, so they can never disagree.
import { Prisma } from '@prisma/client';
import { prisma } from './prisma.js';
import { badRequest } from './errors.js';

const ZERO = new Prisma.Decimal(0);
const HUNDRED = new Prisma.Decimal(100);

const reduce = (price, { type, value }) => {
  const off = type === 'PERCENTAGE' ? price.mul(value).div(HUNDRED) : new Prisma.Decimal(value);
  return Prisma.Decimal.min(price, off).toDecimalPlaces(2);
};

/** Loads the promotions that are running right now. */
export function activePromotions(tx = prisma, now = new Date()) {
  return tx.promotion.findMany({
    where: { isActive: true, startsAt: { lte: now }, endsAt: { gt: now } },
  });
}

/**
 * Finds the price a customer pays for one product. When several promotions
 * apply, the customer gets the best one. Promotions are never added together.
 */
export function priceOf(product, promotions) {
  const listPrice = new Prisma.Decimal(product.price);
  let best = null;
  for (const promotion of promotions) {
    const applies =
      (!promotion.productId && !promotion.categoryId) ||
      promotion.productId === product.id ||
      promotion.categoryId === product.categoryId;
    if (!applies) continue;
    const saving = reduce(listPrice, promotion);
    if (!best || saving.gt(best.saving)) best = { saving, name: promotion.name, endsAt: promotion.endsAt };
  }
  return {
    listPrice,
    unitPrice: best ? listPrice.sub(best.saving) : listPrice,
    promotion: best ? { name: best.name, endsAt: best.endsAt } : null,
  };
}

/** Checks a discount code and returns the amount it takes off the subtotal. */
export async function applyDiscountCode(code, subtotal, tx = prisma, now = new Date()) {
  if (!code) return { discount: ZERO, discountCode: null };
  const found = await tx.discountCode.findUnique({ where: { code: code.trim().toUpperCase() } });
  if (!found || !found.isActive || found.startsAt > now || found.endsAt <= now) {
    throw badRequest('This discount code is not valid or has expired.', undefined, 'INVALID_DISCOUNT_CODE');
  }
  if (subtotal.lt(found.minOrderAmount)) {
    throw badRequest(
      `This code needs a minimum order of LKR ${found.minOrderAmount.toNumber().toLocaleString('en-LK')}.`,
      undefined,
      'DISCOUNT_MINIMUM_NOT_MET',
    );
  }
  if (found.maxUses != null) {
    // Lock the code so two customers cannot both take the last use.
    await tx.$queryRaw`SELECT id FROM "DiscountCode" WHERE id = ${found.id} FOR UPDATE`;
    const used = await tx.order.count({
      where: { discountCodeId: found.id, status: { not: 'CANCELLED' } },
    });
    if (used >= found.maxUses) {
      throw badRequest('This discount code has been fully used.', undefined, 'DISCOUNT_USED_UP');
    }
  }
  return { discount: reduce(subtotal, found), discountCode: found };
}

export async function deliveryFeeFor(district, tx = prisma) {
  const charge = await tx.deliveryCharge.findUnique({ where: { district } });
  if (!charge || !charge.isActive) {
    throw badRequest(`Delivery to ${district} is not available at the moment.`, undefined, 'NO_DELIVERY');
  }
  return charge.fee;
}

/**
 * Prices a list of { product, quantity }.
 * total = items after promotions - discount code + delivery fee
 */
export async function quote({ lines, district, code }, tx = prisma) {
  const promotions = await activePromotions(tx);
  const items = lines.map(({ product, quantity }) => {
    const price = priceOf(product, promotions);
    return { product, quantity, ...price, lineTotal: price.unitPrice.mul(quantity) };
  });
  const subtotal = items.reduce((sum, item) => sum.add(item.lineTotal), ZERO);
  const { discount, discountCode } = await applyDiscountCode(code, subtotal, tx);
  const deliveryFee = district ? await deliveryFeeFor(district, tx) : null;
  return {
    items,
    subtotal,
    discount,
    discountCode,
    deliveryFee,
    total: subtotal.sub(discount).add(deliveryFee ?? ZERO),
  };
}
