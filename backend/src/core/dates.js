// The business works in Sri Lankan time (UTC+05:30, no daylight saving), so
// "today" and "this month" must use that clock wherever the server is hosted.
const OFFSET = '+05:30';
const OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** Date -> '2026-12-09' in Sri Lankan time. */
export const toDay = (date = new Date()) =>
  new Date(date.getTime() + OFFSET_MS).toISOString().slice(0, 10);

/** Date -> '2026-12' in Sri Lankan time. */
export const toMonth = (date = new Date()) => toDay(date).slice(0, 7);

export const startOfDay = (day) => new Date(`${day}T00:00:00${OFFSET}`);

/** The first moment after the given day, for "less than" comparisons. */
export const endOfDay = (day) => new Date(startOfDay(day).getTime() + 24 * 60 * 60 * 1000);

/** Builds a Prisma date filter from optional 'from' and 'to' days. */
export const dayRange = (from, to) =>
  from || to
    ? { ...(from ? { gte: startOfDay(from) } : {}), ...(to ? { lt: endOfDay(to) } : {}) }
    : undefined;

/** 'YYYY-MM-DD' -> Date at midnight UTC, which is how @db.Date columns are stored. */
export const dateOnly = (day) => new Date(`${day}T00:00:00.000Z`);

/** True only for real calendar dates (rejects 2026-02-30). */
export function isRealDay(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const date = dateOnly(day);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day;
}

/** Whole years between a birthday and today. */
export function ageOn(birthDay, today = toDay()) {
  const years = Number(today.slice(0, 4)) - Number(birthDay.slice(0, 4));
  return today.slice(5) >= birthDay.slice(5) ? years : years - 1;
}
