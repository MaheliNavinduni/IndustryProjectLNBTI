import { prisma } from './prisma.js';

/**
 * Records an important action with the user, the time and the old/new values.
 * Pass the transaction client (tx) when the action itself runs in a
 * transaction, so the log entry is saved or cancelled together with it.
 */
export function audit(req, { action, entity, entityId, oldValues, newValues }, tx = prisma) {
  return tx.auditLog.create({
    data: {
      userId: req?.user?.id ?? null,
      ipAddress: req?.ip ?? null,
      action,
      entity,
      entityId: entityId == null ? null : String(entityId),
      oldValues: toJson(oldValues),
      newValues: toJson(newValues),
    },
  });
}

// Converts decimals and dates to plain JSON values.
const toJson = (value) => (value == null ? undefined : JSON.parse(JSON.stringify(value)));

/** Keeps only the fields that really changed, so the log is easy to read. */
export function changes(before, after, fields) {
  const oldValues = {};
  const newValues = {};
  for (const field of fields) {
    if (String(before[field] ?? '') !== String(after[field] ?? '')) {
      oldValues[field] = before[field] ?? null;
      newValues[field] = after[field] ?? null;
    }
  }
  return Object.keys(newValues).length ? { oldValues, newValues } : null;
}
