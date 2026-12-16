import { z } from 'zod';
import { email, emptyToUndefined, flag, money, optionalText, paging, phone, text } from '../../../middleware/validate.js';
import { DISTRICTS, MINIMUM_AGE } from '../../../core/constants.js';

const productId = z.coerce.number({ error: 'Choose a product.' }).int().positive();
const quantity = z.coerce.number({ error: 'Enter a quantity.' }).int('Use a whole number.').min(1, 'The quantity must be at least 1.').max(100, 'The cart can hold at most 100 of one product.');
const district = z.enum(DISTRICTS, { error: 'Choose a district.' });
const discountCode = emptyToUndefined(z.string().trim().max(30).nullish()).transform((value) => value ?? undefined);

export const catalogueSchema = z.object({
  page: paging.page,
  pageSize: z.coerce.number().int().min(1).max(48).default(12),
  category: emptyToUndefined(z.string().max(80).optional()),
  type: emptyToUndefined(z.string().max(60).optional()),
  search: emptyToUndefined(z.string().trim().max(100).optional()),
  minPrice: emptyToUndefined(money.optional()),
  maxPrice: emptyToUndefined(money.optional()),
  featured: emptyToUndefined(flag.optional()),
  inStock: emptyToUndefined(flag.optional()),
  sort: emptyToUndefined(z.enum(['featured', 'price-asc', 'price-desc', 'name', 'newest']).default('featured')),
});

export const slugParams = z.object({ slug: z.string().max(140) });
export const productParams = z.object({ productId });
export const orderParams = z.object({ orderNumber: z.string().max(30) });
export const pagingSchema = z.object({ ...paging, pageSize: z.coerce.number().int().min(1).max(50).default(10) });

export const addItemSchema = z.object({ productId, quantity: quantity.default(1) });
export const quantitySchema = z.object({ quantity });

export const quoteSchema = z.object({ district: emptyToUndefined(district.optional()), discountCode });

export const placeOrderSchema = z.object({
  recipientName: text(100, 'Name'),
  phone,
  addressLine1: text(150, 'Address'),
  addressLine2: optionalText(150),
  city: text(80, 'City or town'),
  district,
  customerNote: optionalText(300),
  paymentMethod: z.enum(['COD', 'BANK_TRANSFER', 'VINT_PAY'], { error: 'Choose a payment method.' }),
  discountCode,
  expectedTotal: money,
  saveAddress: z.boolean().default(false),
  ageConfirmed: z.literal(true, { error: `Please confirm that you are ${MINIMUM_AGE} or older.` }),
});

export const cancelSchema = z.object({ reason: optionalText(300) });

export const addressSchema = z.object({
  label: text(40, 'Label'),
  recipientName: text(100, 'Name'),
  phone,
  line1: text(150, 'Address'),
  line2: optionalText(150),
  city: text(80, 'City or town'),
  district,
  isDefault: z.boolean().default(false),
});

export const reviewSchema = z.object({
  productId,
  rating: z.coerce.number({ error: 'Choose a rating.' }).int().min(1, 'Choose a rating.').max(5),
  comment: text(1000, 'Review').refine((value) => value.length >= 5, 'Write at least a few words.'),
});

export const contactSchema = z.object({
  name: text(100, 'Your name'),
  email,
  phone: emptyToUndefined(phone.nullish()).transform((value) => value ?? null),
  subject: text(120, 'Subject'),
  message: text(2000, 'Message'),
});
