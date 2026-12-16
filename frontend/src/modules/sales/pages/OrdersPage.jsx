import { query } from '../../../app/api.js';
import { useApi, useFilters, useTitle } from '../../../app/hooks.js';
import { ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS, optionsOf } from '../../../lib/status.js';
import { Button } from '../../../components/Button.jsx';
import { DataTable, FilterBar } from '../../../components/DataTable.jsx';
import { Card, PageHeader } from '../../../components/display.jsx';
import { DateRange, Select } from '../../../components/fields.jsx';
import { SearchBox } from '../../../components/SearchBox.jsx';
import { Loaded } from '../../../components/states.jsx';
import { ORDER_COLUMNS } from '../components/columns.jsx';

/** Links from the dashboard can ask for two states at once. Show them too. */
const withCombined = (options, value) =>
  (value?.includes(',') ? [{ value, label: value.split(',').map((part) => options.find((item) => item.value === part)?.label).join(' or ') }, ...options] : options);

export default function OrdersPage() {
  useTitle('Orders');
  const [filters, setFilters, isFiltered] = useFilters();
  const result = useApi(`/sales/orders${query(filters)}`);
  const choose = (name) => (event) => setFilters({ [name]: event.target.value });
  const paymentOptions = withCombined(optionsOf(PAYMENT_STATUS), filters.paymentStatus);
  return (
    <>
      <PageHeader title="Orders">{isFiltered && <Button variant="ghost" to="/staff/sales/orders">Clear filters</Button>}</PageHeader>
      <FilterBar>
        <SearchBox key={isFiltered ? 'search' : 'clear'} label="Order number or customer" value={filters.search} onChange={(search) => setFilters({ search })} />
        <Select label="Order status" placeholder="All" options={withCombined(optionsOf(ORDER_STATUS), filters.status)} value={filters.status ?? ''} onChange={choose('status')} />
        <Select label="Payment" placeholder="All" options={paymentOptions} value={filters.paymentStatus ?? ''} onChange={choose('paymentStatus')} />
        <Select label="Method" placeholder="All" options={optionsOf(PAYMENT_METHOD)} value={filters.paymentMethod ?? ''} onChange={choose('paymentMethod')} />
        <DateRange from={filters.from} to={filters.to} onChange={setFilters} />
      </FilterBar>
      <Card flush><Loaded {...result}>{(rows, meta) => <DataTable caption="Orders" columns={Object.values(ORDER_COLUMNS)} rows={rows} meta={meta} onPage={(page) => setFilters({ page })} />}</Loaded></Card>
    </>
  );
}
