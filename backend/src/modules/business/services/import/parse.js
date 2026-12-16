// Reads rows from a CSV file or from text found by OCR. Every value stays as
// text here. Checking happens in validate.js.
import { parse } from 'csv-parse/sync';
import { badRequest } from '../../../../core/errors.js';

// The headings that people commonly use for each column.
const HEADINGS = {
  orderDate: ['date', 'orderdate', 'saledate', 'day'],
  productText: ['product', 'productname', 'item', 'wine', 'description'],
  quantity: ['quantity', 'qty', 'units', 'bottles', 'count'],
  amount: ['amount', 'total', 'sales', 'salesamount', 'price', 'value', 'amountlkr', 'totallkr'],
  orderReference: ['reference', 'ref', 'orderno', 'ordernumber', 'orderreference', 'order', 'invoice', 'invoiceno'],
};
const MAX_ROWS = 5000;

export function parseCsv(buffer) {
  let table;
  try {
    table = parse(buffer.toString('utf8'), { bom: true, trim: true, skip_empty_lines: true, relax_column_count: true });
  } catch {
    throw badRequest('This file is not a valid CSV file. In Excel, use File, Save As and choose CSV.', undefined, 'INVALID_CSV');
  }
  const [headings = [], ...rows] = table;
  const clean = headings.map((heading) => heading.toLowerCase().replace(/[^a-z]/g, ''));
  const columns = Object.fromEntries(
    Object.entries(HEADINGS).map(([field, names]) => [field, clean.findIndex((heading) => names.includes(heading))]),
  );
  const missing = ['orderDate', 'productText', 'quantity', 'amount'].filter((field) => columns[field] < 0);
  if (missing.length) {
    throw badRequest('The first row of the file must have the headings: date, product, quantity, amount. An order reference column is optional.', undefined, 'MISSING_COLUMNS');
  }
  if (!rows.length) throw badRequest('The file has headings but no rows.', undefined, 'EMPTY_FILE');
  if (rows.length > MAX_ROWS) throw badRequest(`Please import at most ${MAX_ROWS} rows at a time.`);
  return rows.map((cells) => ({
    rawText: cells.join(' | ').slice(0, 500),
    ...Object.fromEntries(
      Object.entries(columns).map(([field, index]) => [field, index < 0 ? null : (cells[index]?.slice(0, 200) ?? '')]),
    ),
  }));
}

const DATE = /(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{1,2}\s+[a-z]{3,9}\.?,?\s+\d{4})/i;

/**
 * Splits one line of a scanned sales book, for example
 *   VW-014  12/03/2025  Heritage Red  2  7,000.00
 * Lines without a date and a number are headings or notes and are skipped.
 */
export function parseOcrLine(line) {
  const rawText = line.replace(/[|[\]{}_]/g, ' ').replace(/\s+/g, ' ').trim();
  const date = rawText.match(DATE);
  if (!date) return null;
  const before = rawText.slice(0, date.index).trim();
  let rest = rawText.slice(date.index + date[0].length).trim();

  // The last number is the amount and the number before it is the quantity.
  const amount = rest.match(/(?:rs\.?|lkr)?\s*(\d[\d,.]*\d|\d)\s*(?:\/[=-])?$/i);
  if (!amount) return null;
  rest = rest.slice(0, amount.index).trim();
  const quantity = rest.match(/(?:^|\s)[x*]?\s*(\d{1,4})\s*[x*]?$/i);
  if (quantity) rest = rest.slice(0, quantity.index).trim();

  return {
    rawText: rawText.slice(0, 500),
    orderDate: date[0],
    productText: rest.replace(/^[-:.,\s]+|[-:.,\s]+$/g, ''),
    quantity: quantity?.[1] ?? '',
    amount: amount[1].trim(),
    orderReference: before.match(/[a-z]*-?\d+$/i)?.[0] ?? null,
  };
}

export const parseOcrText = (text) => text.split('\n').map(parseOcrLine).filter(Boolean);
