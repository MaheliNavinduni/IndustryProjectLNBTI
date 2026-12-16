import { prisma } from '../../../core/prisma.js';
import { audit, changes } from '../../../core/audit.js';
import { randomToken } from '../../../core/crypto.js';
import { getSettings, saveSetting } from '../../../core/settings.js';
import { isSmtpConfigured } from '../../../core/mailer.js';

/** Secrets are never included; the page only learns whether one is stored. */
export async function readSettings() {
  const secret = await prisma.systemSetting.findUnique({ where: { key: 'vintpay.webhookSecret' } });
  return {
    values: await getSettings(),
    smtpConfigured: isSmtpConfigured(),
    webhookSecret: { source: secret ? 'DATABASE' : 'ENV_FILE', updatedAt: secret?.updatedAt ?? null },
  };
}

export async function updateSettings(req, values) {
  const before = await getSettings();
  const diff = changes(before, { ...before, ...values }, Object.keys(values));
  if (!diff) return;
  await prisma.$transaction(async (tx) => {
    for (const [key, value] of Object.entries(diff.newValues)) await saveSetting(key, value ?? '', tx);
    await audit(req, { action: 'SETTINGS_CHANGED', entity: 'SystemSetting', ...diff }, tx);
  });
}

/** Creates a new signing secret. It is shown once and then stored encrypted. */
export async function rotateWebhookSecret(req) {
  const secret = randomToken(32);
  await prisma.$transaction(async (tx) => {
    await saveSetting('vintpay.webhookSecret', secret, tx);
    await audit(req, { action: 'GATEWAY_SECRET_ROTATED', entity: 'SystemSetting', entityId: 'vintpay.webhookSecret' }, tx);
  });
  return { secret };
}
