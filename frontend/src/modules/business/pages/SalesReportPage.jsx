import { useMemo } from 'react';
import { query } from '../../../app/api.js';
import { useApi, useFilters, useTitle } from '../../../app/hooks.js';
import { count, money, period, plural, toDay } from '../../../lib/format.js';
import { PAYMENT_METHOD } from '../../../lib/status.js';
import { BarList, ChartCard, LineTrend } from '../../../components/charts.jsx';
import { DataTable, FilterBar } from '../../../components/DataTable.jsx';
import { Card, PageHeader, StatTile } from '../../../components/display.jsx';
import { DateRange, Select } from '../../../components/fields.jsx';
import { Loaded } from '../../../components/states.jsx';
import { ExportButtons } from '../components/ExportButtons.jsx';

const GROUPS = [{ value: 'day', label: 'Day' }, { value: 'month', label: 'Month' }];
const periodColumns = [
  { label: 'Period', render: (row) => period(row.period) }, { label: 'Orders', number: true, render: (row) => count(row.orders) },
  { label: 'Units', number: true, render: (row) => count(row.units) }, { label: 'Revenue', number: true, render: (row) => money(row.revenue) },
];
const productColumns = [
  { label: 'Product', full: true, render: (row) => <><span className="block font-bold">{row.name}</span><span className="text-xs text-muted">{row.sku}, {row.category}</span></> },
  { label: 'Orders', number: true, render: (row) => count(row.orders) }, { label: 'Units', number: true, render: (row) => count(row.units) }, { label: 'Revenue', number: true, render: (row) => money(row.revenue) },
];

/** Turns rows of (period, category, units) into one row per period. */
function pivot(rows, allPeriods) {
  const names = [...new Set(rows.map((row) => row.category))].sort();
  const empty = Object.fromEntries(names.map((_, index) => [`c${index}`, 0]));
  const periods = new Map(allPeriods.map(({ period: name }) => [name, { period: name, ...empty }]));
  for (const row of rows) {
    periods.get(row.period)[`c${names.indexOf(row.category)}`] = row.units;
  }
  return { names: names.slice(0, 4), rows: names.length ? [...periods.values()] : [] };
}

function Report({ report }) {
  const { totals, byPeriod, byProduct, byMethod, categoryTrend } = report;
  const trend = useMemo(() => pivot(categoryTrend, byPeriod), [categoryTrend, byPeriod]);
  const best = byProduct.toSorted((a, b) => b.units - a.units).slice(0, 8);
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatTile label="Product revenue" value={money(totals.revenue)} note="After discounts, without delivery" />
        <StatTile label="Orders" value={count(totals.orders)} note={`${money(Math.round(totals.averageOrder))} on average`} />
        <StatTile label="Units sold" value={count(totals.units)} />
        <StatTile label="Paid by customers" value={money(totals.received)} note={`${money(totals.deliveryFees)} delivery, ${money(totals.discounts)} discounts`} />
      </div>
      <ChartCard title="Revenue" note="In LKR" rows={byPeriod} columns={periodColumns} rowKey={(row) => row.period}><LineTrend data={byPeriod} x="period" series={[{ key: 'revenue', name: 'Revenue' }]} formatX={period} format={money} /></ChartCard>
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <ChartCard title="Best-selling products" note="Units sold" rows={best} columns={productColumns}><BarList data={best} value="units" /></ChartCard>
        <ChartCard title="Units by category" rows={trend.rows} rowKey={(row) => row.period} columns={[{ label: 'Period', render: (row) => period(row.period) }, ...trend.names.map((name, index) => ({ label: name, number: true, render: (row) => count(row[`c${index}`]) }))]}><LineTrend data={trend.rows} x="period" series={trend.names.map((name, index) => ({ key: `c${index}`, name }))} formatX={period} /></ChartCard>
      </div>
      <Card title="All products" flush><DataTable caption="Sales by product" columns={productColumns} rows={byProduct} /></Card>
      <Card title="Payment methods" flush><DataTable caption="Sales by payment method" rowKey={(row) => row.method} rows={byMethod} columns={[{ label: 'Method', full: true, render: (row) => PAYMENT_METHOD[row.method].label }, { label: 'Orders', number: true, render: (row) => count(row.orders) }, { label: 'Revenue', number: true, render: (row) => money(row.revenue) }]} /></Card>
    </div>
  );
}

export default function SalesReportPage() {
  useTitle('Sales report');
  const [filters, setFilters] = useFilters({ from: toDay(-29), to: toDay(), groupBy: 'day' });
  const result = useApi(`/business/reports/sales${query(filters)}`);
  const { data: categories = [] } = useApi('/inventory/categories');
  const { data: products = [] } = useApi('/business/prices?pageSize=100');
  const choices = (rows) => rows.map(({ id, name }) => ({ value: id, label: name }));
  return (
    <>
      <PageHeader title="Sales report" description={result.data && `${plural(result.data.totals.orders, 'order')} in this period`}><ExportButtons disabled={!result.data} path={(format) => `/business/reports/sales/export${query({ ...filters, format })}`} /></PageHeader>
      <FilterBar>
        <DateRange from={filters.from} to={filters.to} onChange={setFilters} errors={result.error?.details} />
        <Select label="Group by" options={GROUPS} value={filters.groupBy} error={result.error?.details?.groupBy} onChange={(event) => setFilters({ groupBy: event.target.value })} />
        <Select label="Category" placeholder="All categories" options={choices(categories)} value={filters.categoryId ?? ''} onChange={(event) => setFilters({ categoryId: event.target.value })} />
        <Select label="Product" placeholder="All products" options={choices(products)} value={filters.productId ?? ''} onChange={(event) => setFilters({ productId: event.target.value })} />
      </FilterBar>
      <Loaded {...result}>{(report) => <Report report={report} />}</Loaded>
    </>
  );
}
