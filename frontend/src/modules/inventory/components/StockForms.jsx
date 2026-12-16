import { api } from '../../../app/api.js';
import { useFeedback } from '../../../app/feedback.jsx';
import { useApi, useForm } from '../../../app/hooks.js';
import { Button } from '../../../components/Button.jsx';
import { Input, Select, Textarea } from '../../../components/fields.jsx';
import { Alert, FormMessage } from '../../../components/states.jsx';

const toOptions = (rows = []) => rows.map((row) => ({ value: row.id, label: row.name }));
export const useProductOptions = () => toOptions(useApi('/inventory/products?pageSize=100').data);

/** New stock that arrived from a supplier. */
export function ReceiptForm({ productId = '', onDone }) {
  const { success } = useFeedback();
  const products = useProductOptions();
  const suppliers = useApi('/inventory/suppliers?active=true&pageSize=100');
  const form = useForm({ productId, supplierId: '', quantity: '', unitCost: '', referenceNo: '', note: '' }, async (values) => {
    await api.post('/inventory/receipts', values);
    success('The stock was added.');
    onDone();
  });
  return (
    <form {...form.props} className="space-y-4">
      <FormMessage form={form} />
      {suppliers.data?.length === 0 && <Alert tone="warning">Add a supplier first. Every receipt needs one.</Alert>}
      <Select label="Product" placeholder="Choose a product" options={products} {...form.bind('productId')} />
      <Select label="Supplier" placeholder="Choose a supplier" options={toOptions(suppliers.data)} {...form.bind('supplierId')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Quantity received" type="number" min="1" inputMode="numeric" {...form.bind('quantity')} />
        <Input label="Cost per item" optional type="number" min="0" step="0.01" prefix="LKR" {...form.bind('unitCost')} />
      </div>
      <Input label="Supplier invoice number" optional {...form.bind('referenceNo')} />
      <Textarea label="Note" optional rows={2} {...form.bind('note')} />
      <div className="flex justify-end"><Button type="submit" busy={form.busy}>Add stock</Button></div>
    </form>
  );
}

const REASONS = [
  { value: 'BREAKAGE', label: 'Breakage' },
  { value: 'DAMAGE', label: 'Damage' },
  { value: 'COUNT_CORRECTION', label: 'Count correction' },
  { value: 'OTHER', label: 'Other reason' },
];

/** A change of stock that is not a sale and not a delivery from a supplier. */
export function AdjustmentForm({ productId = '', onDone }) {
  const { success } = useFeedback();
  const products = useProductOptions();
  const form = useForm({ productId, reason: '', quantity: '', countedQuantity: '', change: '', note: '' }, async (values) => {
    await api.post('/inventory/adjustments', values);
    success('The stock was corrected.');
    onDone();
  });
  const { reason } = form.values;
  return (
    <form {...form.props} className="space-y-4">
      <FormMessage form={form} />
      <Select label="Product" placeholder="Choose a product" options={products} {...form.bind('productId')} />
      <Select label="Reason" placeholder="Choose a reason" options={REASONS} {...form.bind('reason')} />
      {(reason === 'BREAKAGE' || reason === 'DAMAGE') && <Input label="Items to remove" type="number" min="1" inputMode="numeric" {...form.bind('quantity')} />}
      {reason === 'COUNT_CORRECTION' && <Input label="Quantity you counted" type="number" min="0" inputMode="numeric" hint="Count everything on the shelf, including items reserved for orders." {...form.bind('countedQuantity')} />}
      {reason === 'OTHER' && <Input label="Change" type="number" hint="For example -2 to remove two items, or 5 to add five." {...form.bind('change')} />}
      <Textarea label="Note" optional={reason !== 'OTHER'} rows={2} {...form.bind('note')} />
      <div className="flex justify-end"><Button type="submit" busy={form.busy}>Save adjustment</Button></div>
    </form>
  );
}
