// Every API response has the same shape:
//   success: { success: true, data, meta? }
//   failure: { success: false, error: { code, message, details? } }
import { Prisma } from '@prisma/client';

export const ok = (res, data = null, meta) =>
  res.json({ success: true, data, ...(meta ? { meta } : {}) });

export const created = (res, data) => res.status(201).json({ success: true, data });

/** Sends PostgreSQL decimals (money) as JSON numbers instead of strings. */
export function jsonReplacer(key, value) {
  const original = this[key];
  return Prisma.Decimal.isDecimal(original) ? original.toNumber() : value;
}

/** Turns ?page=2&pageSize=20 into Prisma's skip/take. */
export const pageArgs = ({ page, pageSize }) => ({ skip: (page - 1) * pageSize, take: pageSize });

export const pageMeta = ({ page, pageSize }, total) => ({
  page,
  pageSize,
  total,
  totalPages: Math.max(1, Math.ceil(total / pageSize)),
});

/** Sends a generated file (PDF or CSV) as a download or inline preview. */
export function sendFile(res, { buffer, fileName, type, inline = false }) {
  res.set({
    'Content-Type': type,
    'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${fileName}"`,
    'Cache-Control': 'private, no-store',
  });
  res.send(buffer);
}
