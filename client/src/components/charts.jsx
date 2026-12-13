import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { formatDate, formatMoney } from '../utils/format';

const tick = { fill: 'var(--muted)', fontSize: 12 };

function TooltipBox({ title, children }) {
  return (
    <div className="card max-w-64 px-3 py-2 text-sm shadow-lg">
      <p className="break-words font-medium">{title}</p>
      {children}
    </div>
  );
}

// Overall score of the last scans, oldest to newest.
export function ScoreTrend({ data }) {
  const points = data.map((d, i) => ({ ...d, n: i }));
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={points} margin={{ top: 10, right: 16, bottom: 0, left: -18 }} accessibilityLayer>
        <CartesianGrid stroke="var(--grid)" vertical={false} />
        <XAxis dataKey="n" tick={tick} stroke="var(--axis)" tickLine={false} minTickGap={40}
          tickFormatter={(n) => new Date(points[n].date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} />
        <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={tick} axisLine={false} tickLine={false} />
        <Tooltip
          cursor={{ stroke: 'var(--axis)' }}
          content={({ active, payload }) => active && payload?.length ? (
            <TooltipBox title={payload[0].payload.title}>
              <p>Score {payload[0].payload.score}</p>
              <p className="text-muted">{formatDate(payload[0].payload.date)}</p>
            </TooltipBox>
          ) : null}
        />
        <Line dataKey="score" type="linear" stroke="var(--series-1)" strokeWidth={2} isAnimationActive={false}
          dot={{ r: 4, fill: 'var(--series-1)', stroke: 'var(--surface)', strokeWidth: 2 }} activeDot={{ r: 6 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

// Monthly cost per workload: now vs the plan.
export function CostComparison({ data }) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(160, data.length * 64 + 60)}>
      <BarChart data={data} layout="vertical" barGap={2} margin={{ top: 0, right: 24, bottom: 0, left: 8 }} accessibilityLayer>
        <CartesianGrid stroke="var(--grid)" horizontal={false} />
        <XAxis type="number" tick={tick} axisLine={false} tickLine={false} tickFormatter={(v) => `$${v.toLocaleString('en-US')}`} />
        <YAxis type="category" dataKey="name" width={130} tick={tick} stroke="var(--axis)" tickLine={false} />
        <Tooltip
          cursor={{ fill: 'var(--raised)' }}
          content={({ active, payload }) => active && payload?.length ? (
            <TooltipBox title={payload[0].payload.name}>
              <p>Now {formatMoney(payload[0].payload.now)}</p>
              <p>Planned {formatMoney(payload[0].payload.planned)}</p>
            </TooltipBox>
          ) : null}
        />
        <Legend verticalAlign="top" align="left" height={32} iconType="square" iconSize={10}
          formatter={(value) => <span className="text-sm text-muted">{value}</span>} />
        <Bar dataKey="now" name="Now" fill="var(--series-1)" barSize={16} radius={[0, 4, 4, 0]} isAnimationActive={false} />
        <Bar dataKey="planned" name="Planned" fill="var(--series-2)" barSize={16} radius={[0, 4, 4, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

// Tiny score history for table rows.
export function Sparkline({ values }) {
  if (values.length < 2) return <span className="text-sm text-muted">One scan</span>;
  const x = (i) => 4 + (i / (values.length - 1)) * 72;
  const y = (v) => 24 - (v / 100) * 20;
  return (
    <svg width="80" height="28" role="img" aria-label={`Scores: ${values.join(', ')}`}>
      <title>{`Scores: ${values.join(' → ')}`}</title>
      <polyline points={values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke="var(--series-1)"
        strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r="3.5" fill="var(--series-1)" />
    </svg>
  );
}
