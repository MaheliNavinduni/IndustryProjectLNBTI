import { prisma } from '../../../core/prisma.js';
import { dayRange } from '../../../core/dates.js';
import { pageArgs, pageMeta } from '../../../core/http.js';

const user = { select: { id: true, name: true, email: true, role: { select: { name: true } } } };

export async function listAuditLogs({ from, to, action, entity, search, ...paging }) {
  const where = {
    createdAt: dayRange(from, to),
    action: action || undefined,
    entity: entity || undefined,
    ...(search
      ? { OR: [
          { entityId: { contains: search, mode: 'insensitive' } },
          { user: { name: { contains: search, mode: 'insensitive' } } },
          { user: { email: { contains: search, mode: 'insensitive' } } },
        ] }
      : {}),
  };
  const [total, logs] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({ where, include: { user }, orderBy: { id: 'desc' }, ...pageArgs(paging) }),
  ]);
  return { logs, meta: pageMeta(paging, total) };
}

/** The values offered in the filter lists: only those that really occur. */
export async function auditFilters() {
  const [actions, entities] = await Promise.all([
    prisma.auditLog.groupBy({ by: ['action'], orderBy: { action: 'asc' } }),
    prisma.auditLog.groupBy({ by: ['entity'], orderBy: { entity: 'asc' } }),
  ]);
  return { actions: actions.map((row) => row.action), entities: entities.map((row) => row.entity) };
}

export async function listLoginHistory({ from, to, result, search, ...paging }) {
  const where = {
    createdAt: dayRange(from, to),
    success: result ? result === 'success' : undefined,
    email: search ? { contains: search, mode: 'insensitive' } : undefined,
  };
  const [total, attempts] = await Promise.all([
    prisma.loginAttempt.count({ where }),
    prisma.loginAttempt.findMany({ where, include: { user }, orderBy: { id: 'desc' }, ...pageArgs(paging) }),
  ]);
  return { attempts, meta: pageMeta(paging, total) };
}

export async function listPaymentEvents({ from, to, callbackStatus, search, ...paging }) {
  const where = {
    createdAt: dayRange(from, to),
    callbackStatus: callbackStatus || undefined,
    ...(search
      ? { payment: { OR: [
          { transactionRef: { contains: search, mode: 'insensitive' } },
          { order: { orderNumber: { contains: search, mode: 'insensitive' } } },
        ] } }
      : {}),
  };
  const [total, events] = await Promise.all([
    prisma.paymentEvent.count({ where }),
    prisma.paymentEvent.findMany({
      where,
      include: { payment: { select: { transactionRef: true, method: true, order: { select: { orderNumber: true } } } } },
      orderBy: { id: 'desc' },
      ...pageArgs(paging),
    }),
  ]);
  return { events, meta: pageMeta(paging, total) };
}
