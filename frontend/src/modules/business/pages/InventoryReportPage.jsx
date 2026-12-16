import { query } from '../../../app/api.js';
import { useApi, useFilters, useTitle } from '../../../app/hooks.js';
import { count, date, money, toDay } from '../../../lib/format.js';
import { DataTable, FilterBar } from '../../../components/DataTable.jsx';
import { Badge, Card, PageHeader, StatTile } from '../../../components/display.jsx';
import { DateRange, Select } from '../../../components/fields.jsx';
import { Loaded } from '../../../components/states.jsx';
import { ExportButtons } from '../components/ExportButtons.jsx';

const signed = (value) => (value > 0 ? `+${count(value)}` : count(value));
const name = { label: 'Product', full: true, render: (row) => <><span className="block font-bold">{row.name}</span><span className="text-xs text-muted">{row.sku}, {row.category}</span></> };
const columns = [
  name,
  { label: 'In store', number: true, render: (row) => <>{count(row.onHand)}{row.onHand - row.reserved <= row.reorderLevel && <span className="ml-2"><Badge tone="warning">Low</Badge></span>}</> },
  { label: 'Reserved', number: true, render: (row) => count(row.reserved) },
  { label: 'Received', number: true, render: (row) => count(row.received) },
  { label: 'Sold', number: true, render: (row) => count(row.sold) },
  { label: 'Returned', number: true, render: (row) => count(row.returned) },
  { label: 'Corrected', number: true, render: (row) => signed(row.adjusted) },
  { label: 'Value', number: true, render: (row) => money(row.stockValue) },
];
const slowColumns = [name, { label: 'In store', number: true, render: (row) => count(row.onHand) }, { label: 'Last sold', render: (row) => (row.lastSold ? date(row.lastSold) : 'Never') }, { label: 'Value', number: true, render: (row) => money(row.stockValue) }];

export default function InventoryReportPage() {
  useTitle('Inventory report');
  const [filters, setFilters] = useFilters({ from: toDay(-29), to: toDay() });
  const result = useApi(`/business/reports/inventory${query(filters)}`);
  const { data: categories = [] } = useApi('/inventory/categories');
  return (
    <>
      <PageHeader title="Inventory report" description="Stock as it is now, and how it moved in the chosen period."><ExportButtons disabled={!result.data} path={(format) => `/business/reports/inventory/export${query({ ...filters, format })}`} /></PageHeader>
      <FilterBar>
        <DateRange from={filters.from} to={filters.to} onChange={setFilters} errors={result.error?.details} />
        <Select label="Category" placeholder="All categories" options={categories.map((row) => ({ value: row.id, label: row.name }))} value={filters.categoryId ?? ''} onChange={(event) => setFilters({ categoryId: event.target.value })} />
      </FilterBar>
      <Loaded {...result}>
        {({ totals, products, slowMoving }) => (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
              <StatTile label="Stock value" value={money(totals.stockValue)} note="At selling prices" />
              <StatTile label="Units in store" value={count(totals.onHand)} note={`${count(totals.reserved)} reserved for orders`} />
              <StatTile label="Received" value={count(totals.received)} note="In this period" />
              <StatTile label="Sold" value={count(totals.sold)} note="In this period" />
            </div>
            <Card title="Products" flush><DataTable caption="Stock by product" columns={columns} rows={products} /></Card>
            <Card title="Slow sellers" flush>{slowMoving.length ? <DataTable caption="Products that sold slowly" columns={slowColumns} rows={slowMoving} /> : <p className="px-5 py-6 text-muted">Every product with stock was sold in this period.</p>}</Card>
          </div>
        )}
      </Loaded>
    </>
  );
}
