const ZONE = { timeZone: 'Asia/Colombo' };
const whole = new Intl.NumberFormat('en-LK', { maximumFractionDigits: 0 });
const cents = new Intl.NumberFormat('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const day = new Intl.DateTimeFormat('en-GB', { ...ZONE, day: 'numeric', month: 'short', year: 'numeric' });
const dayAndTime = new Intl.DateTimeFormat('en-GB', { ...ZONE, day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
const dayMonth = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' });
const monthYear = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'short', year: 'numeric' });

/** 3000 -> 'LKR 3,000' and 99.5 -> 'LKR 99.50' */
export const money = (value) => {
  const number = Number(value);
  return `${number < 0 ? '-' : ''}LKR ${(Number.isInteger(number) ? whole : cents).format(Math.abs(number))}`;
};
export const count = (value) => whole.format(value);
/** 'item' -> '1 item', '2 items' */
export const plural = (number, word, many = `${word}s`) => `${count(number)} ${number === 1 ? word : many}`;

export const date = (value) => (value ? day.format(new Date(value)) : '-');
export const dateTime = (value) => (value ? dayAndTime.format(new Date(value)) : '-');
/** '2026-12' -> 'Dec 2026' and '2026-12-09' -> '9 Dec' */
export const period = (value) =>
  (value.length === 7 ? monthYear.format(new Date(`${value}-01T00:00:00Z`)) : dayMonth.format(new Date(`${value}T00:00:00Z`)));

/** Today, or another day, in Sri Lanka as 'YYYY-MM-DD' */
export const toDay = (offset = 0) =>
  new Date(Date.now() + 5.5 * 3600000 + offset * 86400000).toISOString().slice(0, 10);

/** The day of a stored moment, in Sri Lanka as 'YYYY-MM-DD' */
export const dayOf = (value) => new Date(new Date(value).getTime() + 5.5 * 3600000).toISOString().slice(0, 10);

/** 'ORDER_PLACED' -> 'Order placed' */
export const words = (code) => {
  const text = String(code).replaceAll('_', ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
};
export const fileSize = (bytes) => (bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1048576).toFixed(1)} MB`);
