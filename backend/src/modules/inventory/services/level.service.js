// Reading stock: levels, alerts and movement history.
import { Prisma } from '@prisma/client';
import { prisma } from '../../../core/prisma.js';
import { audit } from '../../../core/audit.js';
import { dayRange } from '../../../core/dates.js';
import { notFound } from '../../../core/errors.js';
import { pageArgs, pageMeta } from '../../../core/http.js';

/** OUT when nothing can be sold, LOW at or under the reorder level. */
export const stockStatus = (available, reorderLevel) =>
  available <= 0 ? 'OUT_OF_STOCK' : available <= reorderLevel ? 'LOW_STOCK' : 'IN_STOCK';

const STATUS_SQL = {
  OUT_OF_STOCK: Prisma.sql`i."onHand" - i.reserved <= 0`,
  LOW_STOCK: Prisma.sql`i."onHand" - i.reserved > 0 AND i."onHand" - i.reserved <= i."reorderLevel"`,
  IN_STOCK: Prisma.sql`i."onHand" - i.reserved > i."reorderLevel" AND i."onHand" - i.reserved > 0`,
};

export async function listLevels({ status, categoryId, search, includeInactive, ...paging }) {
  const where = Prisma.join([
    includeInactive ? Prisma.sql`TRUE` : Prisma.sql`p."isActive"`,
    status ? STATUS_SQL[status] : Prisma.sql`TRUE`,
    categoryId ? Prisma.sql`p."categoryId" = ${categoryId}` : Prisma.sql`TRUE`,
    search ? Prisma.sql`(p.name ILIKE ${`%${search}%`} OR p.sku ILIKE ${`%${search}%`})` : Prisma.sql`TRUE`,
  ], ' AND ');
  const { skip, take } = pageArgs(paging);
  const [levels, [{ total }]] = await Promise.all([
    prisma.$queryRaw`
      SELECT p.id, p.name, p.sku, p."isActive", c.name AS category, i."onHand", i.reserved,
             i."onHand" - i.reserved AS available, i."reorderLevel", i."updatedAt"
      FROM "Product" p JOIN "Inventory" i ON i."productId" = p.id JOIN "Category" c ON c.id = p."categoryId"
      WHERE ${where} ORDER BY (i."onHand" - i.reserved - i."reorderLevel"), p.name LIMIT ${take} OFFSET ${skip}`,
    prisma.$queryRaw`
      SELECT COUNT(*)::int AS total FROM "Product" p JOIN "Inventory" i ON i."productId" = p.id WHERE ${where}`,
  ]);
  return {
    levels: levels.map((row) => ({ ...row, status: stockStatus(row.available, row.reorderLevel) })),
    meta: pageMeta(paging, total),
  };
}

export async function setReorderLevel(req, productId, reorderLevel) {
  const before = await prisma.inventory.findUnique({ where: { productId } });
  if (!before) throw notFound('Product');
  const [after] = await prisma.$transaction([
    prisma.inventory.update({ where: { productId }, data: { reorderLevel } }),
    audit(req, {
      action: 'REORDER_LEVEL_CHANGED', entity: 'Product', entityId: productId,
      oldValues: { reorderLevel: before.reorderLevel }, newValues: { reorderLevel },
    }),
  ]);
  return after;
}

export async function listMovements({ productId, type, supplierId, from, to, ...paging }) {
  const where = { productId, supplierId, type: type || undefined, createdAt: dayRange(from, to) };
  const [total, movements] = await Promise.all([
    prisma.stockMovement.count({ where }),
    prisma.stockMovement.findMany({
      where,
      orderBy: { id: 'desc' },
      include: {
        product: { select: { name: true, sku: true } },
        supplier: { select: { name: true } },
        user: { select: { name: true, role: { select: { code: true } } } },
        order: { select: { orderNumber: true } },
      },
      ...pageArgs(paging),
    }),
  ]);
  return { movements, meta: pageMeta(paging, total) };
}

export async function inventoryDashboard() {
  const [[totals], alerts, recent, suppliers] = await Promise.all([
    prisma.$queryRaw`
      SELECT COUNT(*)::int AS products,
             COALESCE(SUM(i."onHand"), 0)::int AS "onHand",
             COALESCE(SUM(i.reserved), 0)::int AS reserved,
             COUNT(*) FILTER (WHERE i."onHand" - i.reserved <= 0)::int AS "outOfStock",
             COUNT(*) FILTER (WHERE ${STATUS_SQL.LOW_STOCK})::int AS "lowStock"
      FROM "Product" p JOIN "Inventory" i ON i."productId" = p.id WHERE p."isActive"`,
    prisma.$queryRaw`
      SELECT p.id, p.name, p.sku, i."onHand", i.reserved, i."onHand" - i.reserved AS available, i."reorderLevel"
      FROM "Product" p JOIN "Inventory" i ON i."productId" = p.id
      WHERE p."isActive" AND i."onHand" - i.reserved <= i."reorderLevel"
      ORDER BY (i."onHand" - i.reserved) LIMIT 20`,
    listMovements({ page: 1, pageSize: 8 }),
    prisma.supplier.count({ where: { isActive: true } }),
  ]);
  return {
    totals: { ...totals, suppliers },
    alerts: alerts.map((row) => ({ ...row, status: stockStatus(row.available, row.reorderLevel) })),
    recentMovements: recent.movements,
  };
}
