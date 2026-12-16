import { prisma } from '../../../core/prisma.js';
import { forbidden, notFound } from '../../../core/errors.js';

// Saved delivery addresses
export const listAddresses = (userId) =>
  prisma.address.findMany({ where: { userId }, orderBy: [{ isDefault: 'desc' }, { id: 'asc' }] });

export async function saveAddress(userId, id, data) {
  await prisma.$transaction(async (tx) => {
    const others = await tx.address.count({ where: { userId, ...(id ? { id: { not: id } } : {}) } });
    const isDefault = data.isDefault || others === 0;
    if (isDefault) await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
    if (id) {
      const { count } = await tx.address.updateMany({ where: { id, userId }, data: { ...data, isDefault } });
      if (!count) throw notFound('Address');
    } else {
      await tx.address.create({ data: { ...data, userId, isDefault } });
    }
  });
  return listAddresses(userId);
}

export async function removeAddress(userId, id) {
  const { count } = await prisma.address.deleteMany({ where: { id, userId } });
  if (!count) throw notFound('Address');
  const [first] = await listAddresses(userId);
  if (first && !first.isDefault) await prisma.address.update({ where: { id: first.id }, data: { isDefault: true } });
  return listAddresses(userId);
}

// Reviews
const hasBought = (userId, productId) =>
  prisma.orderItem.findFirst({ where: { productId, order: { userId, status: 'DELIVERED' } }, select: { id: true } });

/** Every product the customer received, with their review if they wrote one. */
export async function listMyReviews(userId) {
  const products = await prisma.product.findMany({
    where: { orderItems: { some: { order: { userId, status: 'DELIVERED' } } } },
    orderBy: { name: 'asc' },
    select: {
      id: true, name: true, slug: true, isActive: true,
      images: { take: 1, orderBy: { sortOrder: 'asc' }, select: { url: true, altText: true } },
      reviews: { where: { userId }, select: { id: true, rating: true, comment: true, status: true, updatedAt: true } },
    },
  });
  return products.map(({ reviews, ...product }) => ({ product, review: reviews[0] ?? null }));
}

export async function saveReview(userId, { productId, rating, comment }) {
  if (!(await hasBought(userId, productId))) {
    throw forbidden('You can review a product after your order is delivered.', 'NOT_PURCHASED');
  }
  // An edited review goes back to the business manager for approval.
  return prisma.review.upsert({
    where: { userId_productId: { userId, productId } },
    update: { rating, comment, status: 'PENDING', moderatedById: null, moderatedAt: null },
    create: { userId, productId, rating, comment },
  });
}

export async function deleteReview(userId, productId) {
  const { count } = await prisma.review.deleteMany({ where: { userId, productId } });
  if (!count) throw notFound('Review');
}
