import { Undo2 } from 'lucide-react';
import { query } from '../../../app/api.js';
import { useApi, useFilters, useTitle } from '../../../app/hooks.js';
import { DataTable, FilterBar } from '../../../components/DataTable.jsx';
import { Card, PageHeader, Tabs } from '../../../components/display.jsx';
import { DateRange } from '../../../components/fields.jsx';
import { SearchBox } from '../../../components/SearchBox.jsx';
import { EmptyState, Loaded } from '../../../components/states.jsx';
import { ORDER_COLUMNS } from '../components/columns.jsx';

const C = ORDER_COLUMNS;
const ALL = 'CANCELLED,RETURNED';
const COLUMNS = [C.number, C.placed, C.customer, C.total, C.status, C.payment, { label: 'Reason', full: true, render: (order) => order.returnReason ?? order.cancelReason ?? '-' }];

export default function CancellationsPage() {
  useTitle('Cancelled and returned orders');
  const [filters, setFilters] = useFilters({ status: ALL });
  const result = useApi(`/sales/orders${query(filters)}`);
  return (
    <>
      <PageHeader title="Cancelled and returned orders" description="To cancel an order or record a return, open the order. The stock is corrected automatically." />
      <div className="mb-5"><Tabs label="Kind" value={filters.status} onChange={(status) => setFilters({ status })} options={[{ value: ALL, label: 'All' }, { value: 'CANCELLED', label: 'Cancelled' }, { value: 'RETURNED', label: 'Returned' }]} /></div>
      <FilterBar>
        <SearchBox label="Order number or customer" value={filters.search} onChange={(search) => setFilters({ search })} />
        <DateRange from={filters.from} to={filters.to} onChange={setFilters} />
      </FilterBar>
      <Card flush><Loaded {...result}>{(rows, meta) => <DataTable caption="Cancelled and returned orders" columns={COLUMNS} rows={rows} meta={meta} onPage={(page) => setFilters({ page })} empty={<EmptyState icon={Undo2} title="None found" />} />}</Loaded></Card>
    </>
  );
}
