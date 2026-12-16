// Checks every imported row. Errors must be corrected before saving. Warnings
// only ask the business manager to take a second look.
import { isRealDay, toDay } from '../../../../core/dates.js';

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** Accepts 2025-03-12, 12/03/2025 (day first, as used in Sri Lanka) and 12 Mar 2025. */
export function normaliseDate(text) {
  const value = String(text ?? '').trim();
  const pad = (number) => String(number).padStart(2, '0');
  let parts = value.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  let day = parts && `${parts[1]}-${pad(parts[2])}-${pad(parts[3])}`;
  if (!day) {
    parts = value.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/);
    if (parts) day = `${parts[3].length === 2 ? `20${parts[3]}` : parts[3]}-${pad(parts[2])}-${pad(parts[1])}`;
  }
  if (!day) {
    parts = value.match(/^(\d{1,2})\s+([a-z]{3})[a-z]*\.?,?\s+(\d{4})$/i);
    const month = parts ? MONTHS.indexOf(parts[2].toLowerCase()) + 1 : 0;
    if (month) day = `${parts[3]}-${pad(month)}-${pad(parts[1])}`;
  }
  return day && isRealDay(day) ? day : null;
}

/** '7,000.00', 'Rs. 7000/=' and '7 000' all become 7000. */
export function normaliseAmount(text) {
  const value = String(text ?? '').replace(/rs\.?|lkr|\/[=-]|[,\s]/gi, '');
  return /^\d+(\.\d{1,2})?$/.test(value) ? Number(value) : null;
}

export function normaliseQuantity(text) {
  const value = String(text ?? '').trim();
  return /^\d{1,5}$/.test(value) && Number(value) > 0 ? Number(value) : null;
}

const simplify = (text) => String(text ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** The number of letters that must change to turn one word into the other. */
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

/** Finds a product by name or SKU, allowing small spelling or OCR mistakes. */
export function matchProduct(text, products) {
  const wanted = simplify(text);
  if (!wanted) return null;
  const exact = products.find((product) => [product.name, product.sku].some((value) => simplify(value) === wanted));
  if (exact) return { product: exact, exact: true };
  const ranked = products
    .map((product) => ({ product, errors: distance(wanted, simplify(product.name)) }))
    .sort((a, b) => a.errors - b.errors);
  const [best, second] = ranked;
  const close = best && best.errors <= Math.max(1, Math.floor(simplify(best.product.name).length / 4));
  return close && (!second || second.errors > best.errors) ? { product: best.product, exact: false } : null;
}

/** With an order reference a repeat is certain. Without one it is only likely. */
const keyOf = ({ day, productId, quantity, amount, reference }) =>
  reference ? `ref|${simplify(reference)}|${productId}` : `row|${day}|${productId}|${quantity}|${amount}`;

/**
 * rows: the rows of one file. saved: matching records already in the database.
 * Returns each row with productId, errors and warnings filled in.
 */
export function validateRows(rows, products, saved) {
  const today = toDay();
  const seen = new Map(saved.map((record) => [keyOf(record), 'an earlier import']));
  return rows.map((row) => {
    if (row.isExcluded) return { ...row, errors: [], warnings: [] };
    const errors = [];
    const warnings = [];

    const day = normaliseDate(row.orderDate);
    if (!day) errors.push('The date is missing or not valid.');
    else if (day > today) errors.push('The date is in the future.');
    else if (day < '2000-01-01') errors.push('The date is too far in the past.');

    // A product chosen from the list by the manager always wins.
    const chosen = row.isProductChosen ? products.find((product) => product.id === row.productId) : null;
    const match = chosen ? { product: chosen, exact: true } : matchProduct(row.productText, products);
    if (!match) errors.push('The product does not match any product in the system.');
    else if (!match.exact) warnings.push(`"${row.productText}" was read as ${match.product.name}.`);

    const quantity = normaliseQuantity(row.quantity);
    if (!quantity) errors.push('The quantity must be a whole number above zero.');
    const amount = normaliseAmount(row.amount);
    if (amount === null) errors.push('The amount is missing or not valid.');

    if (match && quantity && amount !== null) {
      const expected = Number(match.product.price) * quantity;
      if (amount < expected * 0.4 || amount > expected * 1.6) {
        warnings.push(`At today's price ${quantity} x ${match.product.name} is LKR ${expected.toLocaleString('en-LK')}. Please check the amount.`);
      }
    }
    if (day && match && quantity && amount !== null) {
      const reference = row.orderReference;
      const key = keyOf({ day, productId: match.product.id, quantity, amount, reference });
      const where = seen.get(key);
      if (where && reference) errors.push(`Duplicate: this order and product are already in ${where}.`);
      else if (where && !row.allowDuplicate) errors.push(`Possible duplicate of ${where}. Keep it only if it is a separate sale.`);
      else if (!where) seen.set(key, `row ${row.rowNumber}`);
    }
    return { ...row, productId: match?.product.id ?? null, errors, warnings };
  });
}
