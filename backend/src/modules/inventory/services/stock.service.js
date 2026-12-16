// Every change to a stock quantity goes through this file.
//
//   place order   -> reserve          reserved + n
//   confirm order -> deductReserved   reserved - n, on hand - n
//   cancel order  -> releaseReserved  reserved - n   (before it was confirmed)
//                 -> returnToStock    on hand + n    (after it was confirmed)
//
// Each function must be given a transaction client (tx). The rows are locked
// first, so two customers can never buy the same last bottle.
import { prisma } from '../../../core/prisma.js';
import { audit } from '../../../core/audit.js';
import { badRequest, conflict, notFound } from '../../../core/errors.js';

/** Locks the stock rows, always in the same order so two orders cannot deadlock. */
async function lockStock(tx, productIds) {
  const ids = [...new Set(productIds)].sort((a, b) => a - b);
  const rows = await tx.$queryRaw`
    SELECT i."productId", i."onHand", i."reserved", p.name
    FROM "Inventory" i JOIN "Product" p ON p.id = i."productId"
    WHERE i."productId" = ANY(${ids}) ORDER BY i."productId" FOR UPDATE OF i`;
  return new Map(rows.map((row) => [row.productId, row]));
}

/** Applies one change and writes the matching stock movement. */
async function move(tx, row, { type, onHandChange = 0, reservedChange = 0, ...details }) {
  const onHandAfter = row.onHand + onHandChange;
  const reservedAfter = row.reserved + reservedChange;
  await tx.inventory.update({
    where: { productId: row.productId }, data: { onHand: onHandAfter, reserved: reservedAfter },
  });
  return tx.stockMovement.create({
    data: { productId: row.productId, type, onHandChange, reservedChange, onHandAfter, reservedAfter, ...details },
  });
}

/** items: [{ productId, quantity }]. Saves nothing if any item is short. */
export async function reserve(tx, items, { orderId, userId }) {
  const stock = await lockStock(tx, items.map((item) => item.productId));
  const short = items
    .map((item) => {
      const row = stock.get(item.productId);
      const available = row ? row.onHand - row.reserved : 0;
      return { productId: item.productId, name: row?.name, requested: item.quantity, available };
    })
    .filter((item) => item.available < item.requested);
  if (short.length) {
    const names = short.map((item) => `${item.name} (${item.available} left)`).join(', ');
    throw conflict(`Not enough stock for: ${names}. Please change your cart.`, short, 'OUT_OF_STOCK');
  }
  for (const { productId, quantity } of items) {
    await move(tx, stock.get(productId), { type: 'RESERVATION', reservedChange: quantity, orderId, userId });
  }
}

export async function deductReserved(tx, items, { orderId, userId }) {
  const stock = await lockStock(tx, items.map((item) => item.productId));
  for (const { productId, quantity } of items) {
    await move(tx, stock.get(productId), {
      type: 'DEDUCTION', onHandChange: -quantity, reservedChange: -quantity, orderId, userId,
    });
  }
}

export async function releaseReserved(tx, items, { orderId, userId }) {
  const stock = await lockStock(tx, items.map((item) => item.productId));
  for (const { productId, quantity } of items) {
    await move(tx, stock.get(productId), { type: 'RELEASE', reservedChange: -quantity, orderId, userId });
  }
}

export async function returnToStock(tx, items, { orderId, userId, note }) {
  const stock = await lockStock(tx, items.map((item) => item.productId));
  for (const { productId, quantity } of items) {
    await move(tx, stock.get(productId), { type: 'RETURN', onHandChange: quantity, orderId, userId, note });
  }
}

/** Stock that arrived from a supplier. */
export function receiveStock(req, { productId, supplierId, quantity, unitCost, referenceNo, note }) {
  return prisma.$transaction(async (tx) => {
    const supplier = await tx.supplier.findUnique({ where: { id: supplierId } });
    if (!supplier?.isActive) throw badRequest('Choose an active supplier.', { supplierId: 'Choose an active supplier.' });
    const row = (await lockStock(tx, [productId])).get(productId);
    if (!row) throw notFound('Product');
    const movement = await move(tx, row, {
      type: 'RECEIPT', onHandChange: quantity, supplierId, unitCost, referenceNo, note, userId: req.user.id,
    });
    await audit(req, {
      action: 'STOCK_RECEIVED', entity: 'Product', entityId: productId,
      oldValues: { onHand: row.onHand }, newValues: { onHand: movement.onHandAfter, supplier: supplier.name },
    }, tx);
    return movement;
  });
}

/**
 * Breakage and damage take away a number of items. A count correction sets the
 * quantity that was really counted. "Other" can go either way.
 */
export function adjustStock(req, { productId, reason, quantity, countedQuantity, change, note }) {
  return prisma.$transaction(async (tx) => {
    const row = (await lockStock(tx, [productId])).get(productId);
    if (!row) throw notFound('Product');
    const onHandChange =
      reason === 'COUNT_CORRECTION' ? countedQuantity - row.onHand : reason === 'OTHER' ? change : -quantity;
    if (onHandChange === 0) throw badRequest('The counted quantity is the same as the current stock, so there is nothing to change.');
    if (row.onHand + onHandChange < row.reserved) {
      throw conflict(
        `${row.name} has ${row.onHand} on hand and ${row.reserved} reserved for orders. Stock cannot go below the reserved quantity.`,
        undefined, 'BELOW_RESERVED',
      );
    }
    const movement = await move(tx, row, { type: 'ADJUSTMENT', onHandChange, reason, note, userId: req.user.id });
    await audit(req, {
      action: 'STOCK_ADJUSTED', entity: 'Product', entityId: productId,
      oldValues: { onHand: row.onHand }, newValues: { onHand: movement.onHandAfter, reason, note },
    }, tx);
    return movement;
  });
}
