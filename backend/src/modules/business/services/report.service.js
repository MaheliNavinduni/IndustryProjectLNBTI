// Sales and inventory reports. The adding-up is done by PostgreSQL, so the
// reports stay fast with thousands of orders.
//
// A sale is an order that staff confirmed and that was not cancelled or
// returned. It is counted on the day the customer placed the order.
import { Prisma } from '@prisma/client';
import { prisma, sqlTime } from '../../../core/prisma.js';
import { SALE_STATUSES } from '../../../core/constants.js';
import { endOfDay, startOfDay } from '../../../core/dates.js';

// Times are stored in UTC. This turns them into Sri Lankan calendar time.
const LOCAL = Prisma.sql`(o."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Colombo')`;

const saleFilter = ({ from, to, categoryId, productId }) => Prisma.sql`
  o.status::text IN (${Prisma.join(SALE_STATUSES)})
  AND o."createdAt" >= ${sqlTime(startOfDay(from))} AND o."createdAt" < ${sqlTime(endOfDay(to))}
  ${categoryId ? Prisma.sql`AND p."categoryId" = ${categoryId}` : Prisma.empty}
  ${productId ? Prisma.sql`AND p.id = ${productId}` : Prisma.empty}`;

export async function salesReport(filters) {
  const period = filters.groupBy === 'month' ? Prisma.sql`'YYYY-MM'` : Prisma.sql`'YYYY-MM-DD'`;
  // The sold items are read once. Every part of the report is then added up
  // from that one list, which keeps the report fast when many people open it.
  const [{ totals, ...groups }] = await prisma.$queryRaw`
    WITH sale AS MATERIALIZED (
      SELECT o.id AS "orderId", to_char(${LOCAL}, ${period}) AS period, o."paymentMethod"::text AS method,
             i."productId", i.quantity, i."lineTotal", p.name, p.sku,
             c.id AS "categoryId", c.name AS category, c.kind::text AS kind
      FROM "OrderItem" i JOIN "Order" o ON o.id = i."orderId"
      JOIN "Product" p ON p.id = i."productId" JOIN "Category" c ON c.id = p."categoryId"
      WHERE ${saleFilter(filters)}
    )
    SELECT
      (SELECT to_json(t) FROM (
        SELECT COUNT(DISTINCT "orderId")::int AS orders, COALESCE(SUM(quantity), 0)::int AS units,
               COALESCE(SUM("lineTotal"), 0)::float AS revenue FROM sale) t) AS totals,
      (SELECT json_agg(t) FROM (
        SELECT period, COUNT(DISTINCT "orderId")::int AS orders, SUM(quantity)::int AS units,
               SUM("lineTotal")::float AS revenue FROM sale GROUP BY period ORDER BY period) t) AS "byPeriod",
      (SELECT json_agg(t) FROM (
        SELECT "productId" AS id, name, sku, category, kind, COUNT(DISTINCT "orderId")::int AS orders,
               SUM(quantity)::int AS units, SUM("lineTotal")::float AS revenue
        FROM sale GROUP BY "productId", name, sku, category, kind ORDER BY revenue DESC, name) t) AS "byProduct",
      (SELECT json_agg(t) FROM (
        SELECT "categoryId" AS id, category AS name, SUM(quantity)::int AS units, SUM("lineTotal")::float AS revenue
        FROM sale GROUP BY "categoryId", category ORDER BY "categoryId") t) AS "byCategory",
      (SELECT json_agg(t) FROM (
        SELECT period, category, SUM(quantity)::int AS units, SUM("lineTotal")::float AS revenue
        FROM sale GROUP BY period, "categoryId", category ORDER BY period, "categoryId") t) AS "categoryTrend",
      (SELECT json_agg(t) FROM (
        SELECT method, COUNT(DISTINCT "orderId")::int AS orders, SUM("lineTotal")::float AS revenue
        FROM sale GROUP BY method ORDER BY revenue DESC) t) AS "byMethod"`;

  // Discount codes and delivery fees belong to a whole order, so they make
  // sense only when the report is not limited to one product or category.
  const wholeOrders = !filters.categoryId && !filters.productId;
  const orderTotals = wholeOrders
    ? (await prisma.order.aggregate({
        where: { status: { in: SALE_STATUSES }, createdAt: { gte: startOfDay(filters.from), lt: endOfDay(filters.to) } },
        _sum: { discountAmount: true, deliveryFee: true, totalAmount: true },
      }))._sum
    : null;

  return {
    filters,
    totals: {
      ...totals,
      averageOrder: totals.orders ? totals.revenue / totals.orders : 0,
      discounts: orderTotals ? Number(orderTotals.discountAmount ?? 0) : null,
      deliveryFees: orderTotals ? Number(orderTotals.deliveryFee ?? 0) : null,
      received: orderTotals ? Number(orderTotals.totalAmount ?? 0) : null,
    },
    byPeriod: fillGaps(groups.byPeriod ?? [], filters),
    byProduct: groups.byProduct ?? [],
    byCategory: groups.byCategory ?? [],
    categoryTrend: groups.categoryTrend ?? [],
    byMethod: groups.byMethod ?? [],
  };
}

/** Adds the days or months without sales, so charts do not hide them. */
function fillGaps(rows, { from, to, groupBy }) {
  const found = new Map(rows.map((row) => [row.period, row]));
  return periodsBetween(from, to, groupBy).map(
    (period) => found.get(period) ?? { period, orders: 0, units: 0, revenue: 0 },
  );
}

export function periodsBetween(from, to, groupBy) {
  const periods = [];
  const cursor = new Date(`${groupBy === 'month' ? `${from.slice(0, 7)}-01` : from}T00:00:00Z`);
  const length = groupBy === 'month' ? 7 : 10;
  const last = to.slice(0, length);
  while (cursor.toISOString().slice(0, length) <= last) {
    periods.push(cursor.toISOString().slice(0, length));
    if (groupBy === 'month') cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    else cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return periods;
}

export async function inventoryReport({ from, to, categoryId }) {
  const start = startOfDay(from);
  const end = endOfDay(to);
  const products = await prisma.$queryRaw`
    SELECT p.id, p.name, p.sku, c.name AS category, p.price::float AS price, i."onHand", i.reserved, i."reorderLevel",
           (i."onHand" * p.price)::float AS "stockValue",
           COALESCE(m.received, 0)::int AS received, COALESCE(m.adjusted, 0)::int AS adjusted,
           COALESCE(m.returned, 0)::int AS returned, COALESCE(m.deducted, 0)::int AS sold,
           to_char(last."soldAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Colombo', 'YYYY-MM-DD') AS "lastSold"
    FROM "Product" p
    JOIN "Category" c ON c.id = p."categoryId"
    JOIN "Inventory" i ON i."productId" = p.id
    LEFT JOIN (
      SELECT "productId",
             SUM("onHandChange") FILTER (WHERE type = 'RECEIPT') AS received,
             SUM("onHandChange") FILTER (WHERE type = 'ADJUSTMENT') AS adjusted,
             SUM("onHandChange") FILTER (WHERE type = 'RETURN') AS returned,
             -SUM("onHandChange") FILTER (WHERE type = 'DEDUCTION') AS deducted
      FROM "StockMovement" WHERE "createdAt" >= ${sqlTime(start)} AND "createdAt" < ${sqlTime(end)} GROUP BY "productId"
    ) m ON m."productId" = p.id
    LEFT JOIN (
      SELECT "productId", MAX("createdAt") AS "soldAt" FROM "StockMovement" WHERE type = 'DEDUCTION' GROUP BY "productId"
    ) last ON last."productId" = p.id
    WHERE p."isActive" ${categoryId ? Prisma.sql`AND c.id = ${categoryId}` : Prisma.empty}
    ORDER BY "stockValue" DESC`;
  const sum = (field) => products.reduce((total, row) => total + row[field], 0);
  return {
    filters: { from, to, categoryId },
    totals: {
      products: products.length, onHand: sum('onHand'), reserved: sum('reserved'), stockValue: sum('stockValue'),
      received: sum('received'), sold: sum('sold'),
    },
    products,
    // Products that have stock but sold the least in the chosen period.
    slowMoving: products.filter((row) => row.onHand > 0).sort((a, b) => a.sold - b.sold || b.onHand - a.onHand).slice(0, 5),
  };
}
