import { Parser } from '@json2csv/plainjs';

// A cell that starts with = + - @ can run as a formula when the file is opened
// in Excel, so such text is prefixed with a quote mark.
const safeCell = (value) =>
  typeof value === 'string' && /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;

/** columns: [['Heading', (row) => value], ...] */
export function toCsv(columns, rows) {
  const parser = new Parser({
    fields: columns.map(([label, pick]) => ({ label, value: (row) => safeCell(pick(row)) })),
    withBOM: true,
  });
  return Buffer.from(parser.parse(rows), 'utf8');
}
