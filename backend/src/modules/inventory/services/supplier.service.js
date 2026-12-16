import { prisma } from '../../../core/prisma.js';
import { audit, changes } from '../../../core/audit.js';
import { notFound } from '../../../core/errors.js';
import { pageArgs, pageMeta } from '../../../core/http.js';

const FIELDS = ['name', 'contactPerson', 'phone', 'email', 'address', 'notes', 'isActive'];

export async function listSuppliers({ search, active, ...paging }) {
  const where = {
    isActive: active,
    ...(search
      ? { OR: ['name', 'contactPerson', 'phone', 'email'].map((field) => ({ [field]: { contains: search, mode: 'insensitive' } })) }
      : {}),
  };
  const [total, suppliers] = await Promise.all([
    prisma.supplier.count({ where }),
    prisma.supplier.findMany({
      where, orderBy: { name: 'asc' }, include: { _count: { select: { movements: true } } }, ...pageArgs(paging),
    }),
  ]);
  return { suppliers, meta: pageMeta(paging, total) };
}

export async function getSupplier(id) {
  const supplier = await prisma.supplier.findUnique({
    where: { id },
    include: {
      movements: { take: 20, orderBy: { id: 'desc' }, include: { product: { select: { name: true, sku: true } } } },
    },
  });
  if (!supplier) throw notFound('Supplier');
  return supplier;
}

export function createSupplier(req, data) {
  return prisma.$transaction(async (tx) => {
    const supplier = await tx.supplier.create({ data });
    await audit(req, { action: 'SUPPLIER_CREATED', entity: 'Supplier', entityId: supplier.id, newValues: data }, tx);
    return supplier;
  });
}

export async function updateSupplier(req, id, data) {
  const before = await getSupplier(id);
  const diff = changes(before, data, FIELDS);
  if (!diff) return before;
  return prisma.$transaction(async (tx) => {
    const supplier = await tx.supplier.update({ where: { id }, data });
    await audit(req, { action: 'SUPPLIER_UPDATED', entity: 'Supplier', entityId: id, ...diff }, tx);
    return supplier;
  });
}
