import { prisma } from '../../../core/prisma.js';
import { toDay } from '../../../core/dates.js';
import { salesReport } from './report.service.js';
import { latestPrediction } from './prediction.service.js';

const daysAgo = (days) => toDay(new Date(Date.now() - days * 24 * 60 * 60 * 1000));

export async function businessDashboard() {
  const today = toDay();
  const monthStart = `${today.slice(0, 7)}-01`;
  const [todaySales, monthSales, trend, statuses, lowStock, pendingReviews, prediction] = await Promise.all([
    salesReport({ from: today, to: today, groupBy: 'day' }),
    salesReport({ from: monthStart, to: today, groupBy: 'day' }),
    salesReport({ from: daysAgo(29), to: today, groupBy: 'day' }),
    prisma.order.groupBy({ by: ['status'], _count: true }),
    prisma.$queryRaw`
      SELECT p.id, p.name, i."onHand" - i.reserved AS available, i."reorderLevel"
      FROM "Product" p JOIN "Inventory" i ON i."productId" = p.id
      WHERE p."isActive" AND i."onHand" - i.reserved <= i."reorderLevel"
      ORDER BY (i."onHand" - i.reserved), p.name LIMIT 10`,
    prisma.review.count({ where: { status: 'PENDING' } }),
    latestPrediction(),
  ]);
  const status = Object.fromEntries(statuses.map((row) => [row.status, row._count]));
  return {
    today: todaySales.totals,
    month: monthSales.totals,
    trend: trend.byPeriod,
    ordersByStatus: ['PENDING', 'CONFIRMED', 'PACKED', 'DISPATCHED', 'DELIVERED', 'CANCELLED', 'RETURNED']
      .map((name) => ({ status: name, count: status[name] ?? 0 })),
    bestSellers: trend.byProduct.toSorted((a, b) => b.units - a.units).slice(0, 5),
    lowStock,
    pendingReviews,
    forecast: prediction
      ? { bestSeller: prediction.bestSellers[0] ?? null, months: prediction.model.horizonMonths, usesSampleData: prediction.model.usesSampleData }
      : null,
  };
}
