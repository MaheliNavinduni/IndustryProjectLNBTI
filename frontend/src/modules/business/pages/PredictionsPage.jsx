import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { TrendingUp } from 'lucide-react';
import { api } from '../../../app/api.js';
import { useFeedback } from '../../../app/feedback.jsx';
import { useApi, useForm, useTitle } from '../../../app/hooks.js';
import { count, date, dateTime, period, plural } from '../../../lib/format.js';
import { Button } from '../../../components/Button.jsx';
import { BarList, ChartCard, LineTrend } from '../../../components/charts.jsx';
import { DataTable } from '../../../components/DataTable.jsx';
import { Badge, Card, Details, PageHeader, StatTile } from '../../../components/display.jsx';
import { Select } from '../../../components/fields.jsx';
import { Alert, EmptyState, FormMessage, Loaded } from '../../../components/states.jsx';
import { ExportButtons } from '../components/ExportButtons.jsx';

const SOURCES = {
  REAL: ['Real sales', 'Website orders and imported historical sales'],
  SAMPLE: ['Sample data', 'Invented sales, only to show how the prediction works'],
};
const decimal = (value) => Number(value).toFixed(1);

function Train({ readiness, onDone }) {
  const { success } = useFeedback();
  const first = readiness.sources.find((row) => row.ready)?.source ?? 'REAL';
  const form = useForm({ source: first, horizon: '3' }, async (values) => {
    await api.post('/business/predictions', values);
    success('The model was trained and the prediction is ready.');
    onDone();
  });
  const chosen = readiness.sources.find((row) => row.source === form.values.source);
  return (
    <Card title="Train the model">
      <form {...form.props} className="space-y-5">
        <FormMessage form={form} />
        <fieldset className="grid gap-3 md:grid-cols-2">
          <legend className="sr-only">Sales to learn from</legend>
          {readiness.sources.map((row) => (
            <label key={row.source} className={`flex cursor-pointer gap-3 rounded-md border p-4 has-focus-visible:outline-2 has-focus-visible:outline-burgundy-bright ${form.values.source === row.source ? 'border-burgundy ring-1 ring-burgundy' : 'border-warm-gray-deep'}`}>
              <input type="radio" name="source" value={row.source} checked={form.values.source === row.source} onChange={() => form.set({ source: row.source })} className="mt-1 size-4.5 accent-burgundy" />
              <span><span className="block font-bold">{SOURCES[row.source][0]}</span><span className="block text-sm text-muted">{SOURCES[row.source][1]}</span><span className={`mt-1.5 block text-sm font-semibold ${row.ready ? 'text-success' : 'text-warning'}`}>{row.months ? `${plural(row.months, 'full month')}, ${plural(row.units, 'unit')}` : 'No sales yet'}{!row.ready && `, at least ${readiness.minimumMonths} months needed`}</span></span>
            </label>
          ))}
        </fieldset>
        <div className="flex flex-wrap items-end gap-3"><Select label="Months to predict" className="w-44" options={['1', '2', '3', '4', '5', '6']} {...form.bind('horizon')} /><Button type="submit" icon={TrendingUp} busy={form.busy} disabled={!chosen?.ready}>Train and predict</Button></div>
        {!chosen?.ready && <p className="text-sm text-muted">Add older sales on the <Link to="/staff/business/imports" className="link">historical sales</Link> page first.</p>}
      </form>
    </Card>
  );
}

function ProductChart({ prediction }) {
  const { forecast, history, evaluation, bestSellers } = prediction;
  const products = useMemo(() => [...new Map(forecast.map((row) => [row.productId, row.product]))].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label)), [forecast]);
  const [chosen, setChosen] = useState(bestSellers[0]?.productId ?? products[0]?.value);
  const rows = useMemo(() => {
    const months = new Map();
    const put = (month, part) => months.set(month, { month, ...months.get(month), ...part });
    const mine = (row) => row.productId === Number(chosen);
    history.filter(mine).forEach((row) => put(row.month, { sold: row.quantity }));
    evaluation.filter(mine).forEach((row) => put(row.month, { predicted: row.predicted }));
    forecast.filter(mine).forEach((row) => put(row.month, { predicted: row.predicted }));
    return [...months.values()].sort((a, b) => a.month.localeCompare(b.month));
  }, [chosen, history, evaluation, forecast]);
  return (
    <ChartCard title="Sold and predicted units" note="The last months with both lines show the test: the model predicted them without knowing the real sales." rows={rows} rowKey={(row) => row.month} columns={[{ label: 'Month', render: (row) => period(row.month) }, { label: 'Sold', number: true, render: (row) => (row.sold === undefined ? '-' : count(row.sold)) }, { label: 'Predicted', number: true, render: (row) => (row.predicted === undefined ? '-' : decimal(row.predicted)) }]}>
      <Select label="Product" className="mb-4 max-w-64" options={products} value={chosen} onChange={(event) => setChosen(event.target.value)} />
      <LineTrend data={rows} x="month" series={[{ key: 'sold', name: 'Sold' }, { key: 'predicted', name: 'Predicted', dashed: true }]} formatX={period} format={(value) => (Number.isInteger(value) ? count(value) : decimal(value))} />
    </ChartCard>
  );
}

function Prediction({ prediction }) {
  const { model, forecast, evaluation, bestSellers } = prediction;
  const months = [...new Set(forecast.map((row) => row.month))].sort();
  const products = [...new Map(forecast.map((row) => [row.productId, row.product]))].map(([id, name]) => {
    const values = months.map((month) => forecast.find((row) => row.productId === id && row.month === month)?.predicted ?? 0);
    return { id, name, values, total: values.reduce((sum, value) => sum + value, 0) };
  }).sort((a, b) => b.total - a.total);
  const better = model.mae < model.baselineMae;
  return (
    <div className="space-y-6">
      {model.usesSampleData && <Alert tone="warning" title="This prediction uses sample data">The sales behind it are invented. Do not use these numbers to order stock.</Alert>}
      {model.warnings.map((text) => <Alert key={text} tone="info">{text}</Alert>)}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatTile label="Best seller expected" value={bestSellers[0]?.product ?? '-'} note={`${period(months[0])} to ${period(months.at(-1))}`} />
        <StatTile label="Average error (MAE)" value={`${decimal(model.mae)} units`} note="Per product and month, in the test" />
        <StatTile label="Simple rule" value={`${decimal(model.baselineMae)} units`} note="Error of a three-month average" />
        <StatTile label="Is the model useful?" value={better ? 'Yes' : 'Not yet'} tone={better ? undefined : 'warning'} note={better ? 'Its error is smaller than the simple rule.' : 'The simple rule was as good or better.'} />
      </div>
      <ProductChart prediction={prediction} />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <ChartCard title="Expected sales by product" note={`Units, ${period(months[0])} to ${period(months.at(-1))}`} rows={products} columns={[{ label: 'Product', full: true, render: (row) => row.name }, { label: 'Units', number: true, render: (row) => decimal(row.total) }]}><BarList data={products} value="total" format={(value) => count(Math.round(value))} /></ChartCard>
        <Card title="Expected units per month" flush><DataTable caption="Expected units per month" rows={products} columns={[{ label: 'Product', full: true, render: (row) => <span className="font-bold">{row.name}</span> }, ...months.map((month, index) => ({ label: period(month), number: true, render: (row) => count(Math.round(row.values[index])) }))]} /></Card>
      </div>
      <Card title="Test on months the model did not see" flush><div role="region" aria-label="Test results" tabIndex={0} className="max-h-96 overflow-y-auto"><DataTable caption="Predicted and real sales" rows={evaluation} rowKey={(row) => `${row.productId}-${row.month}`} columns={[{ label: 'Month', render: (row) => period(row.month) }, { label: 'Product', full: true, render: (row) => row.product }, { label: 'Predicted', number: true, render: (row) => decimal(row.predicted) }, { label: 'Sold', number: true, render: (row) => count(row.actual) }, { label: 'Error', number: true, render: (row) => decimal(Math.abs(row.predicted - row.actual)) }]} /></div></Card>
      <Card title="About this model"><Details className="sm:grid-cols-2 xl:grid-cols-4" items={[['Version', model.version], ['Method', model.algorithm], ['Learned from', `${period(model.trainedFrom.slice(0, 7))} to ${period(model.trainedTo.slice(0, 7))}`], ['Tested on', plural(model.holdoutMonths, 'month')], ['Trained', dateTime(model.createdAt)], ['By', model.trainedBy?.name], ...Object.entries(model.details ?? {}).map(([name, value]) => [`Error of ${name} in the first test`, decimal(value)])]} /></Card>
    </div>
  );
}

export default function PredictionsPage() {
  useTitle('Sales prediction');
  const result = useApi('/business/predictions');
  return (
    <>
      <PageHeader title="Sales prediction" description="How many units of every product VINT Wine can expect to sell per month.">{result.data?.prediction && <ExportButtons path={(format) => `/business/predictions/export?format=${format}`} />}</PageHeader>
      <Loaded {...result}>
        {({ prediction, readiness, models }) => (
          <div className="space-y-6">
            <Train readiness={readiness} onDone={result.reload} />
            {prediction ? <Prediction key={prediction.model.id} prediction={prediction} /> : <Card><EmptyState icon={TrendingUp} title="No prediction yet" message="Train the model to see the first one." /></Card>}
            {models.length > 1 && <Card title="Earlier models" flush><DataTable caption="Earlier models" rows={models} columns={[{ label: 'Version', full: true, render: (row) => <span className="font-bold">{row.version}</span> }, { label: 'Trained', render: (row) => date(row.createdAt) }, { label: 'Method', render: (row) => row.algorithm }, { label: 'Data', render: (row) => (row.usesSampleData ? <Badge tone="warning">Sample</Badge> : <Badge tone="info">Real</Badge>) }, { label: 'MAE', number: true, render: (row) => decimal(row.mae) }, { label: 'Simple rule', number: true, render: (row) => decimal(row.baselineMae) }]} /></Card>}
          </div>
        )}
      </Loaded>
    </>
  );
}
