// Turns reports into CSV and PDF files.
import { toCsv } from '../../../core/csv.js';
import { COLOURS, buildPdf, heading, rupees, table } from '../../../core/pdf.js';

const TYPES = { csv: 'text/csv; charset=utf-8', pdf: 'application/pdf' };

const file = (name, format, buffer) => ({ fileName: `${name}.${format}`, type: TYPES[format], buffer });

const section = (doc, title) => {
  if (doc.y > doc.page.height - 160) doc.addPage();
  doc.font('Times-Bold').fontSize(13).fillColor(COLOURS.burgundy).text(title, 48);
  doc.moveDown(0.4);
};
const line = (doc, value) => doc.font('Helvetica').fontSize(10).fillColor(COLOURS.body).text(value, 48);
const right = (label, width, value) => ({ label, width, value, align: 'right' });

export async function exportSales(report, format) {
  const { from, to } = report.filters;
  const name = `sales-report-${from}-to-${to}`;
  if (format === 'csv') {
    return file(name, format, toCsv([
      ['Product', (row) => row.name], ['SKU', (row) => row.sku], ['Category', (row) => row.category],
      ['Orders', (row) => row.orders], ['Units sold', (row) => row.units], ['Sales (LKR)', (row) => row.revenue],
    ], report.byProduct));
  }
  const { totals } = report;
  return file(name, format, await buildPdf((doc) => {
    heading(doc, 'Sales report', [`${from} to ${to}`]);
    line(doc, `Orders: ${totals.orders}     Units sold: ${totals.units}     Product sales: ${rupees(totals.revenue)}`);
    if (totals.received !== null) {
      line(doc, `Discount codes: ${rupees(totals.discounts)}     Delivery fees: ${rupees(totals.deliveryFees)}     Order total: ${rupees(totals.received)}`);
    }
    doc.moveDown(1);
    section(doc, 'Sales by product');
    table(doc, [
      { label: 'Product', width: 4, value: (row) => row.name }, { label: 'Category', width: 2.4, value: (row) => row.category },
      right('Orders', 1.3, (row) => row.orders), right('Units', 1.2, (row) => row.units), right('Sales', 2.4, (row) => rupees(row.revenue)),
    ], report.byProduct);
    section(doc, 'Sales by category');
    table(doc, [
      { label: 'Category', width: 5, value: (row) => row.name },
      right('Units', 2, (row) => row.units), right('Sales', 3, (row) => rupees(row.revenue)),
    ], report.byCategory);
    section(doc, report.filters.groupBy === 'month' ? 'Sales by month' : 'Sales by day');
    table(doc, [
      { label: 'Period', width: 4, value: (row) => row.period },
      right('Orders', 2, (row) => row.orders), right('Units', 2, (row) => row.units), right('Sales', 3, (row) => rupees(row.revenue)),
    ], report.byPeriod.filter((row) => row.orders));
  }));
}

export async function exportInventory(report, format) {
  const { from, to } = report.filters;
  const name = `inventory-report-${from}-to-${to}`;
  if (format === 'csv') {
    return file(name, format, toCsv([
      ['Product', (row) => row.name], ['SKU', (row) => row.sku], ['Category', (row) => row.category],
      ['On hand', (row) => row.onHand], ['Reserved', (row) => row.reserved], ['Reorder level', (row) => row.reorderLevel],
      ['Price (LKR)', (row) => row.price], ['Stock value (LKR)', (row) => row.stockValue], ['Received', (row) => row.received],
      ['Adjusted', (row) => row.adjusted], ['Returned', (row) => row.returned], ['Sold', (row) => row.sold],
      ['Last sold', (row) => row.lastSold ?? ''],
    ], report.products));
  }
  const { totals } = report;
  return file(name, format, await buildPdf((doc) => {
    heading(doc, 'Inventory report', [`Movements from ${from} to ${to}`]);
    line(doc, `Products: ${totals.products}     Units on hand: ${totals.onHand}     Stock value at selling price: ${rupees(totals.stockValue)}`);
    doc.moveDown(1);
    section(doc, 'Stock and movements');
    table(doc, [
      { label: 'Product', width: 3.4, value: (row) => row.name }, right('On hand', 1.3, (row) => row.onHand),
      right('Reserved', 1.5, (row) => row.reserved), right('Received', 1.5, (row) => row.received),
      right('Adjusted', 1.5, (row) => row.adjusted), right('Sold', 1, (row) => row.sold),
      right('Value', 2.4, (row) => rupees(row.stockValue)),
    ], report.products);
    section(doc, 'Slow-moving products');
    table(doc, [
      { label: 'Product', width: 4, value: (row) => row.name }, right('On hand', 2, (row) => row.onHand),
      right('Sold in period', 2, (row) => row.sold), right('Last sold', 2, (row) => row.lastSold ?? 'Never'),
    ], report.slowMoving);
  }));
}

export async function exportPrediction({ model, forecast, evaluation }, format) {
  const name = `sales-prediction-${model.version}`;
  const rows = [
    ...evaluation.map((row) => ({ ...row, type: 'Accuracy check (past month)' })),
    ...forecast.map((row) => ({ ...row, type: 'Forecast' })),
  ];
  if (format === 'csv') {
    return file(name, format, toCsv([
      ['Type', (row) => row.type], ['Month', (row) => row.month], ['Product', (row) => row.product],
      ['Predicted units', (row) => row.predicted], ['Actual units', (row) => row.actual ?? ''],
      ['Model version', () => model.version], ['Uses sample data', () => (model.usesSampleData ? 'Yes' : 'No')],
    ], rows));
  }
  return file(name, format, await buildPdf((doc) => {
    heading(doc, 'Sales prediction', [`Model ${model.version}`, `Created ${model.createdAt.toISOString().slice(0, 10)}`]);
    if (model.usesSampleData) {
      doc.font('Helvetica-Bold').fontSize(10).fillColor(COLOURS.burgundy)
        .text('This model was trained on SAMPLE data. It does not describe the real business.', 48);
    }
    line(doc, `Method: ${model.algorithm}`);
    line(doc, `Average error (MAE): ${Number(model.mae).toFixed(1)} units per product per month`);
    line(doc, 'These figures are estimates, not guaranteed sales.');
    doc.moveDown(1);
    section(doc, 'Estimated monthly demand');
    table(doc, [
      { label: 'Month', width: 2, value: (row) => row.month }, { label: 'Product', width: 5, value: (row) => row.product },
      right('Estimated units', 3, (row) => Math.round(row.predicted)),
    ], forecast);
    section(doc, 'Accuracy check: predicted and actual');
    table(doc, [
      { label: 'Month', width: 2, value: (row) => row.month }, { label: 'Product', width: 4, value: (row) => row.product },
      right('Predicted', 2, (row) => row.predicted.toFixed(1)), right('Actual', 2, (row) => row.actual),
    ], evaluation);
  }));
}
