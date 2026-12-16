import { z } from 'zod';
import { day, email, emptyToUndefined, flag, money, optionalText, paging, phone, text } from '../../../middleware/validate.js';

const id = z.coerce.number({ error: 'Choose one from the list.' }).int().positive();
const optionalId = emptyToUndefined(id.nullish()).transform((value) => value ?? null);
const search = emptyToUndefined(z.string().trim().max(100).optional());
const millilitres = emptyToUndefined(z.coerce.number().int('Use whole millilitres.').min(1).max(10000).nullish())
  .transform((value) => value ?? null);
const quantity = (message) => z.coerce.number({ error: message }).int('Use a whole number.').min(1, message).max(100000);

export const productListSchema = z.object({
  ...paging, search,
  categoryId: emptyToUndefined(id.optional()),
  active: emptyToUndefined(flag.optional()),
});

export const productSchema = z.object({
  sku: text(40, 'SKU').transform((value) => value.toUpperCase())
    .refine((value) => /^[A-Z0-9-]+$/.test(value), 'Use letters, numbers and dashes only.'),
  name: text(120, 'Name'),
  description: text(2000, 'Description'),
  type: optionalText(60),
  volumeMl: millilitres,
  capacityMl: millilitres,
  price: money.refine((value) => value > 0, 'Enter a price above zero.'),
  categoryId: id,
  pairedGlassId: optionalId,
  isFeatured: z.boolean().default(false),
  reorderLevel: z.coerce.number().int('Use a whole number.').min(0).max(100000).default(0),
});

export const activeSchema = z.object({ isActive: z.boolean() });
export const imageSchema = z.object({ altText: z.string().trim().max(200).optional() });
export const imageParams = z.object({ id, imageId: id });

export const categorySchema = z.object({
  name: text(60, 'Name'), kind: z.enum(['WINE', 'GLASS', 'OTHER'], { error: 'Choose a kind.' }), description: optionalText(300),
});

export const levelListSchema = z.object({
  ...paging, search,
  status: emptyToUndefined(z.enum(['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK']).optional()),
  categoryId: emptyToUndefined(id.optional()),
  includeInactive: emptyToUndefined(flag.optional()),
});

export const reorderSchema = z.object({ reorderLevel: z.coerce.number().int('Use a whole number.').min(0, 'Use zero or more.').max(100000) });

export const receiptSchema = z.object({
  productId: id,
  supplierId: id,
  quantity: quantity('Enter the quantity received.'),
  unitCost: emptyToUndefined(money.nullish()).transform((value) => value ?? null),
  referenceNo: optionalText(60),
  note: optionalText(300),
});

export const adjustmentSchema = z
  .object({
    productId: id,
    reason: z.enum(['BREAKAGE', 'DAMAGE', 'COUNT_CORRECTION', 'OTHER'], { error: 'Choose a reason.' }),
    quantity: emptyToUndefined(quantity('Enter how many items to remove.').optional()),
    countedQuantity: emptyToUndefined(z.coerce.number().int('Use a whole number.').min(0).max(100000).optional()),
    change: emptyToUndefined(z.coerce.number().int('Use a whole number.').min(-100000).max(100000).optional()),
    note: optionalText(300),
  })
  .superRefine((value, context) => {
    const need = (path, message) => context.addIssue({ code: 'custom', path: [path], message });
    if (value.reason === 'COUNT_CORRECTION') {
      if (value.countedQuantity === undefined) need('countedQuantity', 'Enter the quantity you counted.');
    } else if (value.reason === 'OTHER') {
      if (!value.change) need('change', 'Enter the change, for example -2 or 5.');
      if (!value.note) need('note', 'Explain the reason for this change.');
    } else if (value.quantity === undefined) {
      need('quantity', 'Enter how many items to remove.');
    }
  });

export const movementListSchema = z.object({
  ...paging,
  productId: emptyToUndefined(id.optional()),
  supplierId: emptyToUndefined(id.optional()),
  type: emptyToUndefined(z.enum(['RECEIPT', 'ADJUSTMENT', 'RESERVATION', 'RELEASE', 'DEDUCTION', 'RETURN']).optional()),
  from: emptyToUndefined(day.optional()),
  to: emptyToUndefined(day.optional()),
});

export const supplierListSchema = z.object({ ...paging, search, active: emptyToUndefined(flag.optional()) });

export const supplierSchema = z.object({
  name: text(120, 'Supplier name'),
  contactPerson: optionalText(100),
  phone: emptyToUndefined(phone.nullish()).transform((value) => value ?? null),
  email: emptyToUndefined(email.nullish()).transform((value) => value ?? null),
  address: optionalText(250),
  notes: optionalText(500),
  isActive: z.boolean().default(true),
});
