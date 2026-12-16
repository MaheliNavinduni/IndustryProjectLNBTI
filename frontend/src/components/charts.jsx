// The charts used on every dashboard, so they all look and behave the same.
import { useState } from 'react';
import {
  Bar, BarChart, CartesianGrid, LabelList, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { ChartColumn, Table2 } from 'lucide-react';
import { count } from '../lib/format.js';
import { Button } from './Button.jsx';
import { Card } from './display.jsx';
import { DataTable } from './DataTable.jsx';
import { EmptyState } from './states.jsx';

const COLOURS = ['var(--color-chart-1)', 'var(--color-chart-2)', 'var(--color-chart-3)', 'var(--color-chart-4)'];
const axis = { stroke: 'none', tick: { fill: '#6f5c53', fontSize: 12 }, tickLine: false };
const grid = { stroke: '#34211c', strokeOpacity: 0.1 };
const short = (value) => (Math.abs(value) >= 1000 ? `${count(value / 1000)}k` : count(value));

/** A chart with a title, a note and a button that shows the same data as a table. */
export function ChartCard({ title, note, rows, columns, rowKey, children, className }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <Card
      title={title} className={className}
      action={rows.length > 0 && <Button variant="ghost" size="sm" icon={asTable ? ChartColumn : Table2} onClick={() => setAsTable(!asTable)}>{asTable ? 'Show chart' : 'Show table'}</Button>}
    >
      {note && <p className="-mt-2 mb-4 text-sm text-muted">{note}</p>}
      {!rows.length ? <EmptyState icon={ChartColumn} title="No data yet" message="The chart appears when there is data for this period." />
        : asTable ? <div role="region" aria-label={title} tabIndex={0} className="max-h-80 overflow-y-auto"><DataTable caption={title} rows={rows} columns={columns} rowKey={rowKey} /></div>
          : children}
    </Card>
  );
}

function Tip({ active, payload, label, formatLabel = (value) => value, format = count }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-sm border border-line bg-white px-3 py-2 text-sm shadow-md">
      <p className="text-muted">{formatLabel(label)}</p>
      {payload.filter((item) => item.value !== null && item.value !== undefined).map((item) => (
        <p key={item.dataKey} className="mt-1 flex items-center gap-2">
          <span aria-hidden className="h-0.5 w-3.5 rounded" style={{ background: item.color }} />
          <span className="font-bold tabular-nums">{format(item.value)}</span>
          {payload.length > 1 && <span className="text-muted">{item.name}</span>}
        </p>
      ))}
    </div>
  );
}

const legend = <Legend itemSorter={null} verticalAlign="top" align="left" height={34} iconType="plainline" iconSize={16} formatter={(name) => <span className="text-sm text-body">{name}</span>} />;

/** series: [{ key, name, dashed }] - at most four lines */
export function LineTrend({ data, x, series, formatX, format = count, height = 270 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 6, right: 12, bottom: 0, left: 0 }} accessibilityLayer>
        <CartesianGrid vertical={false} {...grid} />
        <XAxis dataKey={x} tickFormatter={formatX} minTickGap={32} {...axis} />
        <YAxis width={46} tickFormatter={short} allowDecimals={false} {...axis} />
        <Tooltip content={<Tip formatLabel={formatX} format={format} />} cursor={{ stroke: '#34211c', strokeOpacity: 0.3 }} />
        {series.length > 1 && legend}
        {series.map(({ key, name, dashed, colour }, index) => (
          <Line
            key={key} dataKey={key} name={name} type="linear" stroke={COLOURS[colour ?? index]} strokeWidth={2} strokeLinecap="round"
            strokeDasharray={dashed ? '5 5' : undefined} dot={data.length === 1 ? { r: 4 } : false} activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}
            isAnimationActive={false} connectNulls
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

/** Horizontal bars that compare names, with the value at the end of each bar. */
export function BarList({ data, name = 'name', value, format = count }) {
  return (
    <ResponsiveContainer width="100%" height={data.length * 42 + 8}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 84, bottom: 0, left: 0 }} accessibilityLayer>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey={name} width={132} {...axis} tick={{ fill: '#34211c', fontSize: 13 }} />
        <Tooltip content={<Tip format={format} />} cursor={{ fill: '#34211c', fillOpacity: 0.05 }} />
        <Bar dataKey={value} fill={COLOURS[0]} barSize={18} radius={[0, 4, 4, 0]} isAnimationActive={false}>
          <LabelList dataKey={value} position="right" formatter={format} style={{ fill: '#34211c', fontSize: 12, fontWeight: 600 }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Vertical bars side by side, for example the prediction next to real sales. */
export function GroupedBars({ data, x, series, formatX, format = count, height = 270 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 6, right: 8, bottom: 0, left: 0 }} barGap={2} accessibilityLayer>
        <CartesianGrid vertical={false} {...grid} />
        <XAxis dataKey={x} tickFormatter={formatX} interval={0} {...axis} />
        <YAxis width={46} tickFormatter={short} allowDecimals={false} {...axis} />
        <Tooltip content={<Tip formatLabel={formatX} format={format} />} cursor={{ fill: '#34211c', fillOpacity: 0.05 }} />
        {series.length > 1 && legend}
        {series.map(({ key, name }, index) => (
          <Bar key={key} dataKey={key} name={name} fill={COLOURS[index]} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
