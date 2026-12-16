import { query } from '../../../app/api.js';
import { useApi, useFilters, useTitle } from '../../../app/hooks.js';
import { optionsOf } from '../../../lib/status.js';
import { DataTable, FilterBar } from '../../../components/DataTable.jsx';
import { Card, PageHeader } from '../../../components/display.jsx';
import { DateRange, Select } from '../../../components/fields.jsx';
import { Loaded } from '../../../components/states.jsx';
import { MOVEMENT, MOVEMENT_COLUMNS } from '../components/movements.jsx';
import { useProductOptions } from '../components/StockForms.jsx';

export default function MovementsPage() {
  useTitle('Stock movements');
  const [filters, setFilters] = useFilters();
  const products = useProductOptions();
  const result = useApi(`/inventory/movements${query(filters)}`);
  return (
    <>
      <PageHeader title="Stock movements" description="Every change of stock with its reason. The list is complete, so the numbers on hand can always be explained." />
      <FilterBar>
        <Select label="Product" placeholder="All products" options={products} value={filters.productId ?? ''} onChange={(event) => setFilters({ productId: event.target.value })} />
        <Select label="Movement" placeholder="All" options={optionsOf(MOVEMENT)} value={filters.type ?? ''} onChange={(event) => setFilters({ type: event.target.value })} />
        <DateRange from={filters.from} to={filters.to} onChange={setFilters} />
      </FilterBar>
      <Card flush><Loaded {...result}>{(rows, meta) => <DataTable caption="Stock movements" columns={MOVEMENT_COLUMNS} rows={rows} meta={meta} onPage={(page) => setFilters({ page })} />}</Loaded></Card>
    </>
  );
}
