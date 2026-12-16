// Settings the administrator can change without touching the code.
import { prisma } from './prisma.js';
import { decrypt, encrypt } from './crypto.js';
import { env } from '../config/env.js';

const PLACEHOLDER = 'To be provided by VINT Wine';

// key: [default value, group]
export const SETTING_DEFAULTS = {
  'business.name': ['VINT Wine', 'business'],
  'business.address': ['D/47, 500 Housing Scheme Road, Kiriwandala, Puwakpitiya, Avissawella', 'business'],
  'business.email': ['vintwine@gmail.com', 'business'],
  'business.phone': ['', 'business'],
  'business.whatsapp': ['', 'business'],
  'social.facebook': ['https://www.facebook.com/share/1F5YQWrXX7/', 'business'],
  'social.instagram': ['https://www.instagram.com/cheersvintwine', 'business'],
  'social.tiktok': ['https://www.tiktok.com/@cheersvintwine', 'business'],
  'bank.bankName': [PLACEHOLDER, 'bank'],
  'bank.branch': [PLACEHOLDER, 'bank'],
  'bank.accountName': [PLACEHOLDER, 'bank'],
  'bank.accountNumber': [PLACEHOLDER, 'bank'],
  'bank.instructions': ['Use your order number as the payment reference, then upload a photo of the slip.', 'bank'],
  'email.enabled': ['true', 'email'],
  'email.fromName': ['VINT Wine', 'email'],
  'vintpay.enabled': ['true', 'payment'],
  'vintpay.merchantId': ['VINT-SANDBOX-001', 'payment'],
  'vintpay.sessionMinutes': ['15', 'payment'],
  'vintpay.webhookSecret': ['', 'payment'],
};

export const SECRET_KEYS = ['vintpay.webhookSecret'];

/** Returns every non-secret setting, or only those that start with a prefix. */
export async function getSettings(prefix = '') {
  const rows = await prisma.systemSetting.findMany({ where: { key: { startsWith: prefix } } });
  const saved = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  return Object.fromEntries(
    Object.entries(SETTING_DEFAULTS)
      .filter(([key]) => key.startsWith(prefix) && !SECRET_KEYS.includes(key))
      .map(([key, [fallback]]) => [key, saved[key] ?? fallback]),
  );
}

export async function saveSetting(key, value, tx = prisma) {
  const isSecret = SECRET_KEYS.includes(key);
  const stored = isSecret ? encrypt(value) : value;
  await tx.systemSetting.upsert({
    where: { key },
    update: { value: stored, isSecret },
    create: { key, value: stored, isSecret },
  });
}

/** The signing secret shared by the shop and the VINT Pay sandbox. Server only. */
export async function getWebhookSecret() {
  const row = await prisma.systemSetting.findUnique({ where: { key: 'vintpay.webhookSecret' } });
  return row ? decrypt(row.value) : env.VINTPAY_WEBHOOK_SECRET;
}

export const isPlaceholder = (value) => !value || value === PLACEHOLDER;
