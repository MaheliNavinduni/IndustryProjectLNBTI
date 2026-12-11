// Small helpers shared by every PDF: invoices, packing slips and reports.
import PDFDocument from 'pdfkit';

export const COLOURS = { burgundy: '#430005', body: '#34211c', muted: '#6f5c53', line: '#d9cfc0', band: '#f7f1e3' };

export const rupees = (value) =>
  `LKR ${Number(value).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Runs draw(doc) and returns the finished PDF as a buffer. */
export function buildPdf(draw, options = {}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48, bufferPages: true, ...options });
    const parts = [];
    doc.on('data', (part) => parts.push(part));
    doc.on('end', () => resolve(Buffer.concat(parts)));
    doc.on('error', reject);
    draw(doc);
    const { count } = doc.bufferedPageRange();
    for (let page = 0; page < count; page += 1) {
      doc.switchToPage(page);
      const bottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0; // allow writing inside the footer area
      doc.font('Helvetica').fontSize(8).fillColor(COLOURS.muted)
        .text(`Page ${page + 1} of ${count}`, 48, doc.page.height - 32, { width: doc.page.width - 96, align: 'right' });
      doc.page.margins.bottom = bottom;
    }
    doc.end();
  });
}

export function heading(doc, title, lines = []) {
  doc.font('Times-Bold').fontSize(22).fillColor(COLOURS.burgundy).text('VINT', 48, 48, { characterSpacing: 4 });
  doc.font('Times-Bold').fontSize(16).text(title, 48, 52, { align: 'right' });
  doc.font('Helvetica').fontSize(9).fillColor(COLOURS.muted);
  for (const line of lines) doc.text(line, { align: 'right' });
  doc.moveDown(1.2);
  rule(doc);
}

export function rule(doc) {
  doc.moveTo(48, doc.y).lineTo(doc.page.width - 48, doc.y).lineWidth(0.7).strokeColor(COLOURS.line).stroke();
  doc.moveDown(0.8);
}

/** columns: [{ label, width, align, value(row) }]. Widths are shares of the page. */
export function table(doc, columns, rows) {
  const full = doc.page.width - 96;
  const share = columns.reduce((sum, column) => sum + column.width, 0);
  const widths = columns.map((column) => (column.width / share) * full);

  const drawRow = (cells, { bold = false, fill } = {}) => {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9);
    const height = Math.max(...cells.map((cell, i) => doc.heightOfString(cell, { width: widths[i] - 12 }))) + 10;
    if (doc.y + height > doc.page.height - 64) {
      doc.addPage();
      doc.y = 48;
      if (!bold) drawRow(columns.map((column) => column.label), { bold: true, fill: COLOURS.band });
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9);
    }
    const top = doc.y;
    if (fill) doc.rect(48, top, full, height).fill(fill);
    doc.fillColor(COLOURS.body);
    let x = 48;
    cells.forEach((cell, i) => {
      doc.text(cell, x + 6, top + 5, { width: widths[i] - 12, align: columns[i].align ?? 'left' });
      x += widths[i];
    });
    doc.y = top + height;
    doc.moveTo(48, doc.y).lineTo(48 + full, doc.y).lineWidth(0.4).strokeColor(COLOURS.line).stroke();
  };

  drawRow(columns.map((column) => column.label), { bold: true, fill: COLOURS.band });
  for (const row of rows) drawRow(columns.map((column) => String(column.value(row) ?? '')));
  doc.x = 48;
  doc.moveDown(1);
}
