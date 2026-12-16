// Prepares monthly sales, asks the Python service to train a model, and saves
// the estimates so that the dashboard can show them at any time.
import { Prisma } from '@prisma/client';
import { env } from '../../../config/env.js';
import { prisma, sqlTime } from '../../../core/prisma.js';
import { audit } from '../../../core/audit.js';
import { SALE_STATUSES } from '../../../core/constants.js';
import { dateOnly, startOfDay, toMonth } from '../../../core/dates.js';
import { AppError, badRequest } from '../../../core/errors.js';
import { periodsBetween } from './report.service.js';

export const MINIMUM_MONTHS = 12;
const HOLDOUT_MONTHS = 3;

/**
 * Units sold per product per month.
 * REAL = imported client records plus orders placed on this website.
 * SAMPLE = only rows that were imported as sample data. The two never mix.
 */
export async function monthlySales(source) {
  const thisMonth = startOfDay(`${toMonth()}-01`); // the current month is not complete yet
  const sample = source === 'SAMPLE';
  const rows = await prisma.$queryRaw`
    SELECT "productId", month, SUM(quantity)::int AS quantity FROM (
      SELECT "productId", to_char("orderDate", 'YYYY-MM') AS month, quantity
      FROM "HistoricalSalesRecord" WHERE "isSample" = ${sample} AND "orderDate" < ${dateOnly(`${toMonth()}-01`)}::date
      ${sample ? Prisma.empty : Prisma.sql`
        UNION ALL
        SELECT i."productId", to_char(o."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Colombo', 'YYYY-MM'), i.quantity
        FROM "OrderItem" i JOIN "Order" o ON o.id = i."orderId"
        WHERE o.status::text IN (${Prisma.join(SALE_STATUSES)}) AND o."createdAt" < ${sqlTime(thisMonth)}`}
    ) sales GROUP BY 1, 2 ORDER BY 2`;
  return rows;
}

/** Tells the manager whether there is enough data before they press Train. */
export async function dataReadiness() {
  const describe = async (source) => {
    const rows = await monthlySales(source);
    const months = [...new Set(rows.map((row) => row.month))];
    return {
      source, months: months.length, from: months[0] ?? null, to: months.at(-1) ?? null,
      units: rows.reduce((sum, row) => sum + row.quantity, 0), ready: months.length >= MINIMUM_MONTHS,
    };
  };
  return { minimumMonths: MINIMUM_MONTHS, sources: [await describe('REAL'), await describe('SAMPLE')] };
}

async function callService(body) {
  let response;
  try {
    response = await fetch(`${env.ML_SERVICE_URL}/train`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      signal: AbortSignal.timeout(120_000),
    });
  } catch {
    throw new AppError(503, 'PREDICTION_SERVICE_OFFLINE', 'The prediction service is not running. Start the ml-service and try again.');
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error('Prediction service error:', response.status, JSON.stringify(result).slice(0, 500));
    throw new AppError(response.status === 422 ? 422 : 502, 'TRAINING_FAILED',
      typeof result.detail === 'string' ? result.detail : 'The prediction service could not train a model.');
  }
  return result;
}

export async function trainModel(req, { source, horizon }) {
  const rows = await monthlySales(source);
  const sold = [...new Set(rows.map((row) => row.month))];
  if (sold.length < MINIMUM_MONTHS) {
    throw badRequest(
      `There are ${sold.length} months of ${source === 'SAMPLE' ? 'sample' : 'real'} sales. At least ${MINIMUM_MONTHS} are needed for a useful prediction.`,
      undefined, 'NOT_ENOUGH_DATA',
    );
  }
  const months = periodsBetween(`${sold[0]}-01`, `${sold.at(-1)}-01`, 'month');
  const quantity = new Map(rows.map((row) => [`${row.productId}|${row.month}`, row.quantity]));
  const hasSales = new Set(sold);
  const products = [...new Set(rows.map((row) => row.productId))];

  const result = await callService({
    months,
    horizon,
    holdout: HOLDOUT_MONTHS,
    // A month in which nothing at all was recorded is unknown, not zero.
    products: products.map((id) => ({
      id, sales: months.map((month) => (hasSales.has(month) ? quantity.get(`${id}|${month}`) ?? 0 : null)),
    })),
  });

  const day = (month) => dateOnly(`${month}-01`);
  const model = await prisma.$transaction(async (tx) => {
    const created = await tx.predictionModel.create({
      data: {
        version: result.version,
        algorithm: result.algorithm,
        trainedFrom: day(months[0]),
        trainedTo: day(months.at(-1)),
        trainingMonths: sold.length,
        holdoutMonths: HOLDOUT_MONTHS,
        horizonMonths: horizon,
        mae: result.mae,
        baselineMae: result.baselineMae,
        usesSampleData: source === 'SAMPLE',
        warnings: result.warnings,
        details: result.candidates,
        trainedById: req.user.id,
        results: {
          create: [
            ...result.evaluation.map((row) => ({
              productId: row.productId, month: day(row.month), kind: 'HOLDOUT', predictedQuantity: row.predicted, actualQuantity: row.actual,
            })),
            ...result.forecast.map((row) => ({
              productId: row.productId, month: day(row.month), kind: 'FORECAST', predictedQuantity: row.predicted,
            })),
          ],
        },
      },
    });
    await audit(req, {
      action: 'MODEL_TRAINED', entity: 'PredictionModel', entityId: created.version,
      newValues: { algorithm: created.algorithm, mae: created.mae, baselineMae: created.baselineMae, source, months: sold.length },
    }, tx);
    return created;
  });
  return getPrediction(model.id);
}

export const latestPrediction = async () => {
  const latest = await prisma.predictionModel.findFirst({ orderBy: { id: 'desc' }, select: { id: true } });
  return latest ? getPrediction(latest.id) : null;
};

async function getPrediction(id) {
  const { results, ...model } = await prisma.predictionModel.findUniqueOrThrow({
    where: { id },
    include: {
      trainedBy: { select: { name: true } },
      results: {
        orderBy: [{ month: 'asc' }, { productId: 'asc' }],
        include: { product: { select: { name: true, category: { select: { kind: true } } } } },
      },
    },
  });
  const sales = await monthlySales(model.usesSampleData ? 'SAMPLE' : 'REAL');
  const actual = new Map(sales.map((row) => [`${row.productId}|${row.month}`, row.quantity]));
  const months = new Set(sales.map((row) => row.month));
  const names = new Map(results.map((row) => [row.productId, row.product.name]));

  const rows = results.map((row) => {
    const month = row.month.toISOString().slice(0, 7);
    // When a predicted month is over, its real sales appear beside the estimate.
    const later = months.has(month) ? actual.get(`${row.productId}|${month}`) ?? 0 : null;
    return {
      kind: row.kind, month, productId: row.productId, product: row.product.name, category: row.product.category.kind,
      predicted: row.predictedQuantity.toNumber(), actual: row.actualQuantity ?? later,
    };
  });
  const forecast = rows.filter((row) => row.kind === 'FORECAST');

  const totals = new Map();
  for (const row of forecast.filter((item) => item.category === 'WINE')) {
    const entry = totals.get(row.productId) ?? { productId: row.productId, product: row.product, predicted: 0 };
    entry.predicted += row.predicted;
    totals.set(row.productId, entry);
  }
  return {
    model,
    forecast,
    evaluation: rows.filter((row) => row.kind === 'HOLDOUT'),
    bestSellers: [...totals.values()]
      .map((row) => ({ ...row, predicted: Math.round(row.predicted * 100) / 100 }))
      .sort((a, b) => b.predicted - a.predicted),
    history: sales.map((row) => ({ ...row, product: names.get(row.productId) })).filter((row) => row.product),
  };
}

export const listModels = () =>
  prisma.predictionModel.findMany({
    orderBy: { id: 'desc' }, take: 20, omit: { details: true }, include: { trainedBy: { select: { name: true } } },
  });
