import { prisma } from '../../../core/prisma.js';
import { getSettings, isPlaceholder } from '../../../core/settings.js';
import { isSmtpConfigured } from '../../../core/mailer.js';
import { listBackups } from './backup.service.js';

export async function adminDashboard() {
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [roles, suspended, locked, failedLogins, recentActions, refusedCallbacks, settings, backups] = await Promise.all([
    prisma.role.findMany({ orderBy: { level: 'asc' }, select: { code: true, name: true, _count: { select: { users: true } } } }),
    prisma.user.count({ where: { status: 'SUSPENDED' } }),
    prisma.user.count({ where: { lockedUntil: { gt: new Date() } } }),
    prisma.loginAttempt.count({ where: { success: false, createdAt: { gte: dayAgo } } }),
    prisma.auditLog.findMany({ take: 8, orderBy: { id: 'desc' }, include: { user: { select: { name: true } } } }),
    prisma.paymentEvent.count({ where: { callbackStatus: 'REJECTED', createdAt: { gte: dayAgo } } }),
    getSettings(),
    listBackups(),
  ]);
  return {
    accounts: roles.map((role) => ({ code: role.code, name: role.name, count: role._count.users })),
    suspended,
    locked,
    failedLogins,
    refusedCallbacks,
    recentActions,
    lastBackup: backups[0] ?? null,
    setup: {
      emailReady: isSmtpConfigured(),
      bankDetailsReady: !isPlaceholder(settings['bank.accountNumber']),
      onlinePaymentsEnabled: settings['vintpay.enabled'] === 'true',
    },
  };
}
