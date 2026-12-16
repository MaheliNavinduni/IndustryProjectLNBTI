// The import steps: upload -> read -> check -> correct -> save.
import { prisma } from '../../../../core/prisma.js';
import { audit } from '../../../../core/audit.js';
import { dateOnly } from '../../../../core/dates.js';
import { AppError, badRequest, conflict, notFound } from '../../../../core/errors.js';
import { pageArgs, pageMeta } from '../../../../core/http.js';
import { imageType, removeFile, saveBuffer } from '../../../../core/uploads.js';
import { parseCsv, parseOcrText } from './parse.js';
import { normaliseAmount, normaliseDate, normaliseQuantity, validateRows } from './validate.js';

export async function startImport(req, file, isSample) {
  if (!file) throw badRequest('Please choose a file to upload.');
  const image = imageType(file.buffer);
  const isCsv = !image && /\.(csv|txt)$/i.test(file.originalname);
  if (!image && !isCsv) throw badRequest('Upload a CSV file, or a JPG, PNG or WEBP image of a sales record.', undefined, 'INVALID_FILE_TYPE');

  let rows;
  let ocr = null;
  if (isCsv) {
    rows = parseCsv(file.buffer);
  } else {
    const { readImage } = await import('./ocr.js');
    ocr = await readImage(file.buffer).catch((error) => {
      console.error('OCR failed:', error);
      throw new AppError(422, 'OCR_FAILED', 'The text in this image could not be read. Try a clearer, straight photo.');
    });
    rows = parseOcrText(ocr.text);
  }

  const numbered = rows.map((row, index) => ({ ...row, rowNumber: index + 1 }));
  const { products, records } = await loadContext(prisma);
  const checked = validateRows(numbered, products, records);

  const status = rows.length ? 'REVIEW' : 'FAILED';
  const storedName = await saveBuffer('imports', file.buffer, image?.ext ?? 'csv');
  const saved = await prisma.importedFile.create({
    data: {
      originalName: file.originalname.slice(0, 200),
      storedName,
      source: isCsv ? 'CSV' : 'OCR',
      status,
      isSample,
      ocrConfidence: ocr?.confidence,
      extractedText: ocr?.text,
      errorMessage: rows.length ? null : 'No sales rows were found in this image.',
      uploadedById: req.user.id,
      rows: { createMany: { data: checked } },
    },
  });
  await audit(req, {
    action: 'HISTORY_FILE_UPLOADED', entity: 'ImportedFile', entityId: saved.id,
    newValues: { file: saved.originalName, source: saved.source, rows: rows.length, isSample, ocrConfidence: ocr?.confidence },
  });
  return getImport(saved.id);
}

/** The products and saved records that the rows are compared with. */
async function loadContext(tx) {
  const [products, records] = await Promise.all([
    tx.product.findMany({ select: { id: true, name: true, sku: true, price: true } }),
    tx.historicalSalesRecord.findMany({
      select: { orderDate: true, productId: true, quantity: true, amount: true, orderReference: true },
    }),
  ]);
  return {
    products,
    records: records.map((record) => ({
      day: record.orderDate.toISOString().slice(0, 10), productId: record.productId, quantity: record.quantity,
      amount: record.amount.toNumber(), reference: record.orderReference,
    })),
  };
}

/** Checks all rows again. A correction to one row can fix or cause duplicates. */
async function checkRows(fileId, tx) {
  const rows = await tx.importRow.findMany({ where: { fileId }, orderBy: { rowNumber: 'asc' } });
  const { products, records } = await loadContext(tx);
  const checked = validateRows(rows, products, records);
  for (const [index, row] of checked.entries()) {
    const before = rows[index];
    const same = before.productId === row.productId
      && before.errors.join() === row.errors.join() && before.warnings.join() === row.warnings.join();
    if (!same) {
      await tx.importRow.update({
        where: { id: row.id }, data: { productId: row.productId, errors: row.errors, warnings: row.warnings },
      });
    }
  }
}

export async function listImports(paging) {
  const [total, files] = await Promise.all([
    prisma.importedFile.count(),
    prisma.importedFile.findMany({
      orderBy: { id: 'desc' }, ...pageArgs(paging), omit: { extractedText: true, storedName: true },
      include: { uploadedBy: { select: { name: true } }, _count: { select: { rows: true, records: true } } },
    }),
  ]);
  return { files, meta: pageMeta(paging, total) };
}

export async function getImport(id) {
  const file = await prisma.importedFile.findUnique({
    where: { id }, omit: { storedName: true },
    include: { uploadedBy: { select: { name: true } }, rows: { orderBy: { rowNumber: 'asc' } } },
  });
  if (!file) throw notFound('Import');
  const active = file.rows.filter((row) => !row.isExcluded);
  return {
    ...file,
    summary: {
      total: file.rows.length,
      excluded: file.rows.length - active.length,
      withErrors: active.filter((row) => row.errors.length).length,
      withWarnings: active.filter((row) => row.warnings.length).length,
      ready: active.filter((row) => !row.errors.length).length,
    },
  };
}

async function requireReview(id, tx = prisma) {
  const [file] = await tx.$queryRaw`SELECT id, status::text, "isSample" FROM "ImportedFile" WHERE id = ${id} FOR UPDATE`;
  if (!file) throw notFound('Import');
  if (file.status !== 'REVIEW') throw conflict('This import is already finished.');
  return file;
}

export async function updateRow(fileId, rowId, data) {
  await prisma.$transaction(async (tx) => {
    await requireReview(fileId, tx);
    const changes = data.productId ? { ...data, isProductChosen: true } : data;
    const { count } = await tx.importRow.updateMany({ where: { id: rowId, fileId }, data: changes });
    if (!count) throw notFound('Row');
    await checkRows(fileId, tx);
  }, { timeout: 60000 });
  return getImport(fileId);
}

/** Saves the checked rows as historical sales records. */
export async function commitImport(req, id) {
  const count = await prisma.$transaction(async (tx) => {
    const file = await requireReview(id, tx);
    await checkRows(id, tx); // another file may have been imported meanwhile
    const rows = await tx.importRow.findMany({ where: { fileId: id, isExcluded: false } });
    if (!rows.length) throw badRequest('There are no rows to save.');
    const bad = rows.filter((row) => row.errors.length).length;
    if (bad) throw badRequest(`${bad} rows still have errors. Correct or exclude them first.`, undefined, 'ROWS_HAVE_ERRORS');
    await tx.historicalSalesRecord.createMany({
      data: rows.map((row) => ({
        fileId: id,
        isSample: file.isSample,
        productId: row.productId,
        orderDate: dateOnly(normaliseDate(row.orderDate)),
        quantity: normaliseQuantity(row.quantity),
        amount: normaliseAmount(row.amount),
        orderReference: row.orderReference || null,
      })),
    });
    await tx.importedFile.update({ where: { id }, data: { status: 'IMPORTED', importedAt: new Date() } });
    await audit(req, { action: 'HISTORY_IMPORTED', entity: 'ImportedFile', entityId: id, newValues: { records: rows.length, isSample: file.isSample } }, tx);
    return rows.length;
  }, { timeout: 60000 });
  return { records: count };
}

/** Removes an import and every record that came from it. */
export async function removeImport(req, id) {
  const file = await prisma.importedFile.findUnique({ where: { id }, include: { _count: { select: { records: true } } } });
  if (!file) throw notFound('Import');
  await prisma.$transaction([
    prisma.importedFile.delete({ where: { id } }),
    audit(req, {
      action: 'HISTORY_IMPORT_REMOVED', entity: 'ImportedFile', entityId: id,
      oldValues: { file: file.originalName, records: file._count.records, isSample: file.isSample },
    }),
  ]);
  await removeFile('imports', file.storedName);
}

export async function importFileOf(id) {
  const file = await prisma.importedFile.findUnique({ where: { id }, select: { storedName: true } });
  if (!file) throw notFound('Import');
  return file.storedName;
}
