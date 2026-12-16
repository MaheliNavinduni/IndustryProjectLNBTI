import { prisma } from '../../../core/prisma.js';
import { audit } from '../../../core/audit.js';
import { notFound } from '../../../core/errors.js';

export const listCharges = () => prisma.deliveryCharge.findMany({ orderBy: { district: 'asc' } });

/** Saves several districts at once. Saved charges count as confirmed. */
export async function saveCharges(req, charges) {
  await prisma.$transaction(async (tx) => {
    for (const { id, fee, isActive } of charges) {
      const before = await tx.deliveryCharge.findUnique({ where: { id } });
      if (!before) throw notFound('District');
      await tx.deliveryCharge.update({ where: { id }, data: { fee, isActive, isConfirmed: true } });
      if (!before.fee.equals(fee) || before.isActive !== isActive) {
        await audit(req, {
          action: 'DELIVERY_CHARGE_CHANGED', entity: 'DeliveryCharge', entityId: before.district,
          oldValues: { fee: before.fee, isActive: before.isActive }, newValues: { fee, isActive },
        }, tx);
      }
    }
  });
  return listCharges();
}
