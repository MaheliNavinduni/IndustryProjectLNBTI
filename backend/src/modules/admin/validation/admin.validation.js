import { z } from 'zod';
import { day, email, emptyToUndefined, paging, phone, text } from '../../../middleware/validate.js';
import { STAFF_ROLES } from '../../../core/constants.js';

const search = emptyToUndefined(z.string().trim().max(100).optional());
const dates = { from: emptyToUndefined(day.optional()), to: emptyToUndefined(day.optional()) };
const code = emptyToUndefined(z.string().max(60).optional());

export const userListSchema = z.object({
  ...paging,
  type: z.enum(['staff', 'customer']).default('staff'),
  role: emptyToUndefined(z.enum(STAFF_ROLES).optional()),
  status: emptyToUndefined(z.enum(['ACTIVE', 'SUSPENDED', 'LOCKED']).optional()),
  search,
});

const staff = { name: text(100, 'Name'), phone, role: z.enum(STAFF_ROLES, { error: 'Choose a role.' }) };
export const createStaffSchema = z.object({ ...staff, email });
export const updateStaffSchema = z.object(staff);

export const statusSchema = z
  .object({ status: z.enum(['ACTIVE', 'SUSPENDED']), reason: z.string().trim().max(300).optional() })
  .refine((value) => value.status === 'ACTIVE' || value.reason, { path: ['reason'], message: 'Enter a reason for suspending the account.' });

export const permissionsSchema = z.object({ permissions: z.array(z.string().max(60)).max(100) });

export const auditListSchema = z.object({ ...paging, ...dates, action: code, entity: code, search });
export const loginListSchema = z.object({
  ...paging, ...dates, result: emptyToUndefined(z.enum(['success', 'failed']).optional()), search,
});
export const paymentEventListSchema = z.object({
  ...paging, ...dates, search,
  callbackStatus: emptyToUndefined(z.enum(['NOT_A_CALLBACK', 'PROCESSED', 'DUPLICATE', 'REJECTED']).optional()),
});

const link = z.union([z.literal(''), z.url({ protocol: /^https$/, error: 'Enter a full address that starts with https://' })]);
const onOff = z.enum(['true', 'false']);
const short = (max = 150) => z.string().trim().max(max);

// Only these keys can be changed. The signing secret has its own route.
export const settingsSchema = z.strictObject({
  'business.name': text(100, 'Business name'),
  'business.address': text(250, 'Address'),
  'business.email': email,
  'business.phone': z.union([z.literal(''), phone]),
  'business.whatsapp': z.union([z.literal(''), phone]),
  'social.facebook': link,
  'social.instagram': link,
  'social.tiktok': link,
  'bank.bankName': short(),
  'bank.branch': short(),
  'bank.accountName': short(),
  'bank.accountNumber': short(40),
  'bank.instructions': short(500),
  'email.enabled': onOff,
  'email.fromName': text(80, 'Sender name'),
  'vintpay.enabled': onOff,
  'vintpay.merchantId': text(60, 'Merchant ID'),
  'vintpay.sessionMinutes': z.string().regex(/^\d+$/, 'Enter whole minutes.')
    .refine((value) => Number(value) >= 1 && Number(value) <= 60, 'Choose between 1 and 60 minutes.'),
}).partial();

export const restoreSchema = z.object({ confirmation: z.string().max(200) });
