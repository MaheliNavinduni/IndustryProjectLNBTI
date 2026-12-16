import { z } from 'zod';
import { day, emptyToUndefined, money, paging, text } from '../../../middleware/validate.js';

const id = z.coerce.number({ error: 'Choose one from the list.' }).int().positive();
const optionalId = emptyToUndefined(id.optional());
const search = emptyToUndefined(z.string().trim().max(100).optional());

const DAY_MS = 24 * 60 * 60 * 1000;
const inOrder = (value) => value.from <= value.to;
const orderMessage = { path: ['to'], message: 'The end date must be after the start date.' };
const format = z.enum(['csv', 'pdf'], { error: 'Choose CSV or PDF.' });

const salesFields = {
  from: day, to: day, groupBy: emptyToUndefined(z.enum(['day', 'month']).default('day')), categoryId: optionalId, productId: optionalId,
};
const short = (value) => value.groupBy === 'month' || (Date.parse(value.to) - Date.parse(value.from)) / DAY_MS <= 366;
const shortMessage = { path: ['groupBy'], message: 'Use monthly totals for periods longer than one year.' };
export const salesReportSchema = z.object(salesFields).refine(inOrder, orderMessage).refine(short, shortMessage);
export const salesExportSchema = z.object({ ...salesFields, format }).refine(inOrder, orderMessage).refine(short, shortMessage);

const inventoryFields = { from: day, to: day, categoryId: optionalId };
export const inventoryReportSchema = z.object(inventoryFields).refine(inOrder, orderMessage);
export const inventoryExportSchema = z.object({ ...inventoryFields, format }).refine(inOrder, orderMessage);

export const priceListSchema = z.object({ ...paging, search });
export const priceSchema = z.object({ price: money.refine((value) => value > 0, 'Enter a price above zero.') });

const offer = {
  type: z.enum(['PERCENTAGE', 'FIXED'], { error: 'Choose a discount type.' }),
  value: money.refine((value) => value > 0, 'Enter a value above zero.'),
  startDay: day,
  endDay: day,
  isActive: z.boolean().default(true),
};
const checkOffer = (value, context) => {
  if (value.type === 'PERCENTAGE' && value.value > 90) {
    context.addIssue({ code: 'custom', path: ['value'], message: 'Use a percentage of 90 or less.' });
  }
  if (value.endDay < value.startDay) {
    context.addIssue({ code: 'custom', path: ['endDay'], message: 'The end date must be after the start date.' });
  }
};

export const promotionSchema = z
  .object({
    name: text(100, 'Name'), ...offer, scope: z.enum(['ALL', 'CATEGORY', 'PRODUCT']), productId: optionalId, categoryId: optionalId,
  })
  .superRefine((value, context) => {
    checkOffer(value, context);
    if (value.scope === 'PRODUCT' && !value.productId) context.addIssue({ code: 'custom', path: ['productId'], message: 'Choose a product.' });
    if (value.scope === 'CATEGORY' && !value.categoryId) context.addIssue({ code: 'custom', path: ['categoryId'], message: 'Choose a category.' });
  });

export const codeSchema = z
  .object({
    code: text(30, 'Code').transform((value) => value.toUpperCase()).refine((value) => /^[A-Z0-9-]{3,30}$/.test(value), 'Use 3 or more letters, numbers or dashes.'),
    ...offer,
    minOrderAmount: money.default(0),
    maxUses: emptyToUndefined(z.coerce.number().int('Use a whole number.').min(1).max(1_000_000).nullish()).transform((value) => value ?? null),
  })
  .superRefine(checkOffer);

export const chargesSchema = z.object({
  charges: z.array(z.object({ id, fee: money, isActive: z.boolean() })).min(1, 'Nothing was changed.').max(50),
});

export const reviewListSchema = z.object({
  ...paging, status: emptyToUndefined(z.enum(['PENDING', 'APPROVED', 'HIDDEN']).optional()),
});
export const moderateSchema = z.object({ status: z.enum(['APPROVED', 'HIDDEN'], { error: 'Choose approve or hide.' }) });

// Historical data and predictions
export const importListSchema = z.object(paging);
// A form that carries a file sends its other fields as text.
export const uploadSchema = z.object({ isSample: z.enum(['true', 'false']).default('false').transform((value) => value === 'true') });
export const rowParams = z.object({ id, rowId: id });

const cell = z.string().trim().max(200).optional();
export const rowSchema = z.object({
  orderDate: cell, quantity: cell, amount: cell, orderReference: cell.nullable(),
  productId: id.nullable().optional(),
  isExcluded: z.boolean().optional(),
  allowDuplicate: z.boolean().optional(),
});

export const trainSchema = z.object({
  source: z.enum(['REAL', 'SAMPLE'], { error: 'Choose which sales to use.' }),
  horizon: z.coerce.number().int().min(1).max(6).default(3),
});
export const exportSchema = z.object({ format });
