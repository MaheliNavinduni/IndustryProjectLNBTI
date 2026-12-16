import { query } from '../../../app/api.js';
import { useApi, useFilters, useTitle } from '../../../app/hooks.js';
import { dateTime, money } from '../../../lib/format.js';
import { PAYMENT_METHOD, PAYMENT_STATUS, optionsOf } from '../../../lib/status.js';
import { DataTable, FilterBar } from '../../../components/DataTable.jsx';
import { Card, PageHeader, StatusBadge, Tabs } from '../../../components/display.jsx';
import { DateRange, Select } from '../../../components/fields.jsx';
import { SearchBox } from '../../../components/SearchBox.jsx';
import { Loaded } from '../../../components/states.jsx';
import { orderLink } from '../components/columns.jsx';
import { PaymentActions } from '../components/PaymentActions.jsx';

const QUICK = [
  { value: '', label: 'All payments' },
  { value: 'SLIP_SUBMITTED', label: 'Slips to check' },
  { value: 'PENDING,FAILED,TIMED_OUT', label: 'Online problems' },
  { value: 'REFUND_DUE', label: 'Refunds due' },
];

export default function PaymentsPage() {
  useTitle('Payments');
  const [filters, setFilters] = useFilters();
  const result = useApi(`/sales/payments${query(filters)}`);
  const columns = [
    { label: 'Started', render: (row) => dateTime(row.createdAt) },
    { label: 'Order', render: (row) => orderLink(row.order.orderNumber) },
    { label: 'Customer', render: (row) => row.order.user.name },
    { label: 'Method', render: (row) => PAYMENT_METHOD[row.method].label },
    { label: 'Amount', number: true, render: (row) => money(row.amount) },
    { label: 'Status', render: (row) => <div className="text-right md:text-left"><StatusBadge map={PAYMENT_STATUS} value={row.status} />{(row.failureReason ?? row.rejectionReason) && <p className="mt-1 max-w-56 text-xs text-muted">{row.failureReason ?? row.rejectionReason}</p>}</div> },
    { label: '', full: true, render: (row) => <PaymentActions payment={row} orderStatus={row.order.status} onDone={result.reload} /> },
  ];
  return (
    <>
      <PageHeader title="Payments" description="Check bank slips, follow online payments, and record cash and refunds." />
      <div className="mb-5"><Tabs label="Quick filters" value={filters.status ?? ''} options={QUICK} onChange={(status) => setFilters({ status })} /></div>
      <FilterBar>
        <SearchBox label="Order or transaction number" value={filters.search} onChange={(search) => setFilters({ search })} />
        <Select label="Method" placeholder="All" options={optionsOf(PAYMENT_METHOD)} value={filters.method ?? ''} onChange={(event) => setFilters({ method: event.target.value })} />
        <Select label="Status" placeholder="All" options={optionsOf(PAYMENT_STATUS)} value={filters.status?.includes(',') ? '' : filters.status ?? ''} onChange={(event) => setFilters({ status: event.target.value })} />
        <DateRange from={filters.from} to={filters.to} onChange={setFilters} />
      </FilterBar>
      <Card flush><Loaded {...result}>{(rows, meta) => <DataTable caption="Payments" columns={columns} rows={rows} meta={meta} onPage={(page) => setFilters({ page })} />}</Loaded></Card>
    </>
  );
}
