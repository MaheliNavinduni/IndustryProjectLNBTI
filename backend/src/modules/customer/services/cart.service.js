import { prisma } from '../../../core/prisma.js';
import { badRequest, conflict, notFound } from '../../../core/errors.js';
import { activePromotions } from '../../../core/pricing.js';
import { toCard } from './catalogue.service.js';

export const PRODUCT_INCLUDE = { category: true, images: { orderBy: { sortOrder: 'asc' } }, inventory: true };

const findCart = (userId) =>
  prisma.cart.upsert({ where: { userId }, update: {}, create: { userId }, select: { id: true } });

/** The cart always shows today's prices and stock, never saved copies. */
export async function getCart(userId) {
  const [items, promotions] = await Promise.all([
    prisma.cartItem.findMany({ where: { cart: { userId } }, orderBy: { id: 'asc' }, include: { product: { include: PRODUCT_INCLUDE } } }),
    activePromotions(),
  ]);
  const lines = items.map(({ product, quantity }) => {
    const card = toCard(product, promotions);
    return {
      product: card,
      quantity,
      lineTotal: card.price.mul(quantity),
      problem: !product.isActive ? 'This product is no longer sold.'
        : card.available === 0 ? 'This product is out of stock.'
          : card.available < quantity ? `Only ${card.available} left in stock.` : null,
    };
  });
  return {
    items: lines,
    itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
    subtotal: lines.reduce((sum, line) => sum + line.lineTotal.toNumber(), 0),
    canCheckout: lines.length > 0 && lines.every((line) => !line.problem),
  };
}

async function checkStock(productId, quantity) {
  const product = await prisma.product.findUnique({ where: { id: productId }, include: { inventory: true } });
  if (!product?.isActive) throw notFound('Product');
  const available = product.inventory.onHand - product.inventory.reserved;
  if (available < 1) throw conflict(`${product.name} is out of stock.`, undefined, 'OUT_OF_STOCK');
  if (available < quantity) throw conflict(`Only ${available} of ${product.name} left in stock.`, undefined, 'OUT_OF_STOCK');
}

/** Adds to the quantity that is already in the cart. */
export async function addItem(userId, { productId, quantity }) {
  const cart = await findCart(userId);
  const key = { cartId_productId: { cartId: cart.id, productId } };
  const existing = await prisma.cartItem.findUnique({ where: key });
  const total = (existing?.quantity ?? 0) + quantity;
  if (total > 100) throw badRequest('The cart can hold at most 100 of one product.');
  await checkStock(productId, total);
  await prisma.cartItem.upsert({ where: key, update: { quantity: total }, create: { cartId: cart.id, productId, quantity } });
  return getCart(userId);
}

export async function setQuantity(userId, productId, quantity) {
  await checkStock(productId, quantity);
  const { count } = await prisma.cartItem.updateMany({ where: { productId, cart: { userId } }, data: { quantity } });
  if (!count) throw notFound('Cart item');
  return getCart(userId);
}

export async function removeItem(userId, productId) {
  await prisma.cartItem.deleteMany({ where: { productId, cart: { userId } } });
  return getCart(userId);
}
