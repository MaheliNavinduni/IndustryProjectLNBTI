import { Link } from 'react-router';
import { Banknote, CalendarDays, ShoppingBag, Star } from 'lucide-react';
import { useApi, useTitle } from '../../../app/hooks.js';
import { count, money, period, plural } from '../../../lib/format.js';
import { ORDER_STATUS } from '../../../lib/status.js';
import { BarList, ChartCard, LineTrend } from '../../../components/charts.jsx';
import { Card, DashboardHeader, StatTile, StatusBadge } from '../../../components/display.jsx';
import { Loaded } from '../../../components/states.jsx';

const trendColumns = [
  { label: 'Day', render: (row) => period(row.period) }, { label: 'Orders', number: true, render: (row) => count(row.orders) },
  { label: 'Units', number: true, render: (row) => count(row.units) }, { label: 'Revenue', number: true, render: (row) => money(row.revenue) },
];
const sellerColumns = [
  { label: 'Product', full: true, render: (row) => row.name }, { label: 'Units', number: true, render: (row) => count(row.units) }, { label: 'Revenue', number: true, render: (row) => money(row.revenue) },
];

export default function BusinessDashboardPage() {
  useTitle('Business dashboard');
  const result = useApi('/business/dashboard');
  return (
    <>
      <DashboardHeader image="contact" position="50% 45%" title="Business dashboard" description="Sales count from the moment an order is confirmed. Cancelled and returned orders are left out." />
      <Loaded {...result}>
        {({ today, month, trend, ordersByStatus, bestSellers, lowStock, pendingReviews, forecast }) => (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
              <StatTile icon={Banknote} label="Revenue today" value={money(today.revenue)} note={plural(today.orders, 'order')} to="/staff/business/reports/sales" />
              <StatTile icon={CalendarDays} label="Revenue this month" value={money(month.revenue)} note={`${plural(month.orders, 'order')}, ${plural(month.units, 'item')}`} />
              <StatTile icon={ShoppingBag} label="Average order" value={money(Math.round(month.averageOrder))} note="This month, without delivery" />
              <StatTile icon={Star} label="Reviews to check" value={count(pendingReviews)} tone={pendingReviews ? 'warning' : undefined} to="/staff/business/reviews?status=PENDING" />
            </div>
            <ChartCard title="Revenue per day" note="Last 30 days, in LKR" rows={trend} columns={trendColumns} rowKey={(row) => row.period}><LineTrend data={trend} x="period" series={[{ key: 'revenue', name: 'Revenue' }]} formatX={period} format={money} /></ChartCard>
            <div className="grid items-start gap-6 xl:grid-cols-2">
              <ChartCard title="Best-selling products" note="Units sold in 30 days" rows={bestSellers} columns={sellerColumns}><BarList data={bestSellers} value="units" /></ChartCard>
              <div className="space-y-6">
                <Card title="Sales prediction">
                  {forecast ? <><p className="text-muted">Expected best seller</p><p className="mt-1 font-serif text-2xl font-bold text-burgundy">{forecast.bestSeller?.product ?? 'not known yet'}</p>{forecast.bestSeller && <p className="mt-1">About {plural(Math.round(forecast.bestSeller.predicted), 'unit')} in {forecast.months === 1 ? 'one month' : `${forecast.months} months`}</p>}{forecast.usesSampleData && <p className="mt-3 text-sm font-semibold text-warning">Based on sample data, not on real sales.</p>}<Link to="/staff/business/predictions" className="link mt-4 inline-block text-sm">See the prediction</Link></>
                    : <p className="text-muted">No prediction yet. <Link to="/staff/business/predictions" className="link">Train the model</Link></p>}
                </Card>
                <Card title="Orders by status"><ul className="grid gap-x-8 gap-y-2.5 sm:grid-cols-2">{ordersByStatus.map((row) => <li key={row.status} className="flex items-center justify-between gap-3"><StatusBadge map={ORDER_STATUS} value={row.status} /><span className="font-bold tabular-nums">{count(row.count)}</span></li>)}</ul></Card>
                <Card title="Low stock">{lowStock.length ? <ul className="divide-y divide-line">{lowStock.map((row) => <li key={row.id} className="flex justify-between gap-4 py-2.5"><span>{row.name}</span><span className="font-bold text-danger">{plural(row.available, 'unit')} left</span></li>)}</ul> : <p className="text-muted">Every product has enough stock.</p>}</Card>
              </div>
            </div>
          </div>
        )}
      </Loaded>
    </>
  );
}
