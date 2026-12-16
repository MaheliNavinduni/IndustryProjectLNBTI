import { prisma } from '../../../core/prisma.js';
import { audit } from '../../../core/audit.js';
import { notFound } from '../../../core/errors.js';
import { pageArgs, pageMeta } from '../../../core/http.js';

export async function listReviews({ status, ...paging }) {
  const where = { status: status || undefined };
  const [total, reviews] = await Promise.all([
    prisma.review.count({ where }),
    prisma.review.findMany({
      where, orderBy: { updatedAt: 'desc' }, ...pageArgs(paging),
      include: {
        user: { select: { name: true } }, product: { select: { name: true, slug: true } }, moderatedBy: { select: { name: true } },
      },
    }),
  ]);
  return { reviews, meta: pageMeta(paging, total) };
}

export async function moderateReview(req, id, status) {
  const before = await prisma.review.findUnique({ where: { id } });
  if (!before) throw notFound('Review');
  return prisma.$transaction(async (tx) => {
    const review = await tx.review.update({
      where: { id }, data: { status, moderatedById: req.user.id, moderatedAt: new Date(), updatedAt: before.updatedAt },
    });
    await audit(req, {
      action: 'REVIEW_MODERATED', entity: 'Review', entityId: id, oldValues: { status: before.status }, newValues: { status },
    }, tx);
    return review;
  });
}
