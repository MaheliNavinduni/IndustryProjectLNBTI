import { prisma } from '../../../core/prisma.js';
import { audit } from '../../../core/audit.js';
import { pageArgs, pageMeta } from '../../../core/http.js';

export async function listEnquiries({ handled, ...paging }) {
  const where = handled === undefined ? {} : { handledAt: handled ? { not: null } : null };
  const [total, enquiries] = await Promise.all([
    prisma.contactMessage.count({ where }),
    prisma.contactMessage.findMany({ where, orderBy: { id: 'desc' }, ...pageArgs(paging) }),
  ]);
  return { enquiries, meta: pageMeta(paging, total) };
}

export async function setHandled(req, id, handled) {
  const enquiry = await prisma.contactMessage.update({
    where: { id }, data: { handledAt: handled ? new Date() : null },
  });
  await audit(req, { action: 'ENQUIRY_UPDATED', entity: 'ContactMessage', entityId: id, newValues: { handled } });
  return enquiry;
}
