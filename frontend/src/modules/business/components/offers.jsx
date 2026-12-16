// Promotions lower prices in the shop by themselves. Discount codes are typed
// by the customer at checkout. Both share the same fields and table cells.
import { useState } from 'react';
import { Plus, Tag, TicketPercent } from 'lucide-react';
import { api } from '../../../app/api.js';
import { useFeedback } from '../../../app/feedback.jsx';
import { useApi, useForm } from '../../../app/hooks.js';
import { count, date, dayOf, money, toDay } from '../../../lib/format.js';
import { Button } from '../../../components/Button.jsx';
import { DataTable } from '../../../components/DataTable.jsx';
import { Card, StatusBadge } from '../../../components/display.jsx';
import { Checkbox, Input, Select } from '../../../components/fields.jsx';
import { Modal } from '../../../components/Modal.jsx';
import { EmptyState, FormMessage, Loaded } from '../../../components/states.jsx';

const STATE = {
  RUNNING: { label: 'Running', tone: 'success' }, SCHEDULED: { label: 'Planned', tone: 'info' },
  ENDED: { label: 'Ended', tone: 'neutral' }, OFF: { label: 'Switched off', tone: 'warning' },
};
const TYPES = [{ value: 'PERCENTAGE', label: 'Percentage' }, { value: 'FIXED', label: 'Fixed amount (LKR)' }];
const SCOPES = [{ value: 'ALL', label: 'All products' }, { value: 'CATEGORY', label: 'One category' }, { value: 'PRODUCT', label: 'One product' }];

// An offer is stored until the first moment after its last day.
const lastDay = (row) => new Date(row.endsAt).getTime() - 1;

const offerOf = (row) => ({
  type: row.type ?? 'PERCENTAGE', value: row.value ? String(row.value) : '', startDay: row.startsAt ? dayOf(row.startsAt) : toDay(), endDay: row.endsAt ? dayOf(lastDay(row)) : toDay(14), isActive: row.isActive ?? true,
});
const discount = (row) => (row.type === 'PERCENTAGE' ? `${count(row.value)}%` : money(row.value));
const commonColumns = [
  { label: 'Discount', number: true, render: discount },
  { label: 'Period', render: (row) => `${date(row.startsAt)} to ${date(lastDay(row))}` },
  { label: 'State', render: (row) => <StatusBadge map={STATE} value={row.state} /> },
];

const OfferFields = ({ form }) => (
  <>
    <div className="grid gap-4 sm:grid-cols-2"><Select label="Discount type" options={TYPES} {...form.bind('type')} /><Input label={form.values.type === 'PERCENTAGE' ? 'Percent' : 'Amount (LKR)'} inputMode="decimal" {...form.bind('value')} /></div>
    <div className="grid gap-4 sm:grid-cols-2"><Input label="First day" type="date" {...form.bind('startDay')} /><Input label="Last day" type="date" min={form.values.startDay} {...form.bind('endDay')} /></div>
    <Checkbox label="Switched on" {...form.bindCheck('isActive')} />
  </>
);

function PromotionForm({ row, onDone }) {
  const { success } = useFeedback();
  const { data: products = [] } = useApi('/business/prices?pageSize=100');
  const { data: categories = [] } = useApi('/inventory/categories');
  const form = useForm({ name: row.name ?? '', scope: row.productId ? 'PRODUCT' : row.categoryId ? 'CATEGORY' : 'ALL', productId: row.productId ?? '', categoryId: row.categoryId ?? '', ...offerOf(row) }, async (values) => {
    if (row.id) await api.put(`/business/promotions/${row.id}`, values);
    else await api.post('/business/promotions', values);
    success('The promotion was saved.');
    onDone();
  });
  const choices = (rows) => rows.map(({ id, name }) => ({ value: id, label: name }));
  return (
    <form {...form.props} className="space-y-4">
      <FormMessage form={form} />
      <Input label="Name" hint="Customers see this name on the product." {...form.bind('name')} />
      <Select label="Applies to" options={SCOPES} {...form.bind('scope')} />
      {form.values.scope === 'PRODUCT' && <Select label="Product" placeholder="Choose a product" options={choices(products)} {...form.bind('productId')} />}
      {form.values.scope === 'CATEGORY' && <Select label="Category" placeholder="Choose a category" options={choices(categories)} {...form.bind('categoryId')} />}
      <OfferFields form={form} />
      <div className="flex justify-end"><Button type="submit" busy={form.busy}>Save promotion</Button></div>
    </form>
  );
}

function CodeForm({ row, onDone }) {
  const { success } = useFeedback();
  const form = useForm({ code: row.code ?? '', ...offerOf(row), minOrderAmount: String(row.minOrderAmount ?? 0), maxUses: row.maxUses ?? '' }, async (values) => {
    if (row.id) await api.put(`/business/discount-codes/${row.id}`, values);
    else await api.post('/business/discount-codes', values);
    success('The discount code was saved.');
    onDone();
  });
  return (
    <form {...form.props} className="space-y-4">
      <FormMessage form={form} />
      <Input label="Code" hint="Letters, numbers and dashes, for example NEWYEAR-10" {...form.bind('code')} />
      <OfferFields form={form} />
      <div className="grid gap-4 sm:grid-cols-2"><Input label="Smallest order (LKR)" inputMode="decimal" {...form.bind('minOrderAmount')} /><Input label="Can be used" optional inputMode="numeric" hint="Number of orders. Empty means no limit." {...form.bind('maxUses')} /></div>
      <div className="flex justify-end"><Button type="submit" busy={form.busy}>Save code</Button></div>
    </form>
  );
}

function OfferTable({ path, columns, noun, icon, text, Form }) {
  const result = useApi(path);
  const [editing, setEditing] = useState(null);
  const add = <Button icon={Plus} onClick={() => setEditing({})}>Add {noun}</Button>;
  const all = [...columns, ...commonColumns, { label: '', full: true, render: (row) => <div className="md:text-right"><Button size="sm" variant="ghost" onClick={() => setEditing(row)}>Edit</Button></div> }];
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><p className="max-w-xl text-muted">{text}</p>{result.data?.length > 0 && add}</div>
      <Card flush><Loaded {...result}>{(rows) => <DataTable caption={noun} columns={all} rows={rows} empty={<EmptyState icon={icon} title={`No ${noun}s yet`}>{add}</EmptyState>} />}</Loaded></Card>
      <Modal open={Boolean(editing)} title={editing?.id ? `Edit ${noun}` : `Add ${noun}`} onClose={() => setEditing(null)}><Form row={editing ?? {}} onDone={() => { setEditing(null); result.reload(); }} /></Modal>
    </>
  );
}

export const PromotionsTab = () => (
  <OfferTable
    path="/business/promotions" noun="promotion" icon={Tag} Form={PromotionForm}
    text="A promotion lowers the price in the shop by itself. If two promotions fit, the customer gets the lower price."
    columns={[{ label: 'Name', full: true, render: (row) => <span className="font-bold">{row.name}</span> }, { label: 'Applies to', render: (row) => row.product?.name ?? row.category?.name ?? 'All products' }]}
  />
);

export const CodesTab = () => (
  <OfferTable
    path="/business/discount-codes" noun="discount code" icon={TicketPercent} Form={CodeForm}
    text="Customers type a code at checkout. It lowers the subtotal, not the delivery charge."
    columns={[{ label: 'Code', full: true, render: (row) => <span className="font-bold">{row.code}</span> }, { label: 'Smallest order', number: true, render: (row) => money(row.minOrderAmount) }, { label: 'Used', number: true, render: (row) => `${count(row.timesUsed)}${row.maxUses ? ` of ${count(row.maxUses)}` : ''}` }]}
  />
);
