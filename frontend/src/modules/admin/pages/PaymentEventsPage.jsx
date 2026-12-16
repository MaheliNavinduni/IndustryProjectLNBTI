import { query } from '../../../app/api.js';
import { useApi, useFilters, useTitle } from '../../../app/hooks.js';
import { dateTime, words } from '../../../lib/format.js';
import { PAYMENT_METHOD } from '../../../lib/status.js';
import { DataTable, FilterBar } from '../../../components/DataTable.jsx';
import { Card, PageHeader, StatusBadge } from '../../../components/display.jsx';
import { DateRange, Select } from '../../../components/fields.jsx';
import { SearchBox } from '../../../components/SearchBox.jsx';
import { Loaded } from '../../../components/states.jsx';

const CALLBACK = {
  NOT_A_CALLBACK: { label: 'Shop event', tone: 'neutral' },
  PROCESSED: { label: 'Callback accepted', tone: 'success' },
  DUPLICATE: { label: 'Duplicate ignored', tone: 'info' },
  REJECTED: { label: 'Callback refused', tone: 'danger' },
};
const COLUMNS = [
  { label: 'Time', render: (row) => dateTime(row.createdAt) },
  { label: 'Order', render: (row) => <span className="font-semibold">{row.payment?.order.orderNumber ?? '-'}</span> },
  { label: 'Transaction', render: (row) => <span className="break-all">{row.payment?.transactionRef ?? '-'}</span> },
  { label: 'Method', render: (row) => PAYMENT_METHOD[row.payment?.method]?.label ?? '-' },
  { label: 'Event', render: (row) => words(row.type) },
  { label: 'Source', render: (row) => <StatusBadge map={CALLBACK} value={row.callbackStatus} /> },
  { label: 'Details', full: true, render: (row) => <span className="break-words text-muted">{row.message}</span> },
];

export default function PaymentEventsPage() {
  useTitle('Payment events');
  const [filters, setFilters] = useFilters();
  const result = useApi(`/admin/payment-events${query(filters)}`);
  return (
    <>
      <PageHeader title="Payment events" description="Everything that happened to each payment, including messages from the VINT Pay sandbox that were repeated or refused." />
      <FilterBar>
        <SearchBox label="Search order or transaction" value={filters.search} onChange={(search) => setFilters({ search })} />
        <Select label="Source" placeholder="All" options={Object.entries(CALLBACK).map(([value, { label }]) => ({ value, label }))} value={filters.callbackStatus ?? ''} onChange={(event) => setFilters({ callbackStatus: event.target.value })} />
        <DateRange from={filters.from} to={filters.to} onChange={setFilters} />
      </FilterBar>
      <Card flush><Loaded {...result}>{(rows, meta) => <DataTable caption="Payment events" columns={COLUMNS} rows={rows} meta={meta} onPage={(page) => setFilters({ page })} />}</Loaded></Card>
    </>
  );
}
