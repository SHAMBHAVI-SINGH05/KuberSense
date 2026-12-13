import Icon from './Icon';
import SeverityBadge from './SeverityBadge';
import { SEVERITIES, scoreLevel } from '../utils/format';

// Small pieces used on many pages. Keeping them here makes every page look the same.

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="flex flex-wrap items-start gap-3">
      <div className="min-w-0 max-w-3xl">
        <h1 className="text-2xl font-semibold tracking-tight break-words">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {children && <div className="no-print ml-auto flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Section({ title, hint, action, children, className = '' }) {
  return (
    <section className={`card p-5 ${className}`}>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {hint && <p className="text-sm text-muted">{hint}</p>}
        </div>
        {action && <div className="ml-auto">{action}</div>}
      </div>
      {children}
    </section>
  );
}

export function Loading({ label = 'Loading…' }) {
  return <p role="status" className="py-16 text-center text-sm text-muted">{label}</p>;
}

export function ErrorBox({ message, onRetry }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg bg-bad-soft px-4 py-3 text-sm text-bad-ink">
      <span>{message}</span>
      {onRetry && <button type="button" onClick={onRetry} className="font-medium underline">Try again</button>}
    </div>
  );
}

export function Empty({ title, children }) {
  return (
    <div className="card px-6 py-14 text-center">
      <p className="font-semibold">{title}</p>
      <div className="mx-auto mt-1 max-w-md text-sm text-muted">{children}</div>
    </div>
  );
}

export function SeverityCounts({ counts }) {
  const present = SEVERITIES.filter((s) => counts[s] > 0);
  if (present.length === 0) return <span className="text-sm text-good-ink">No issues</span>;
  return <span className="flex flex-wrap gap-1.5">{present.map((s) => <SeverityBadge key={s} severity={s} count={counts[s]} />)}</span>;
}

// PASS / FAIL of the deploy gate. Scans saved before gates existed show nothing.
export function GateBadge({ gate }) {
  if (typeof gate?.passed !== 'boolean') return <span className="text-sm text-muted">—</span>;
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold ${
      gate.passed ? 'bg-good-soft text-good-ink' : 'bg-bad-soft text-bad-ink'}`}>
      <Icon name={gate.passed ? 'check' : 'cross'} className="h-3.5 w-3.5" />
      {gate.passed ? 'Pass' : 'Fail'}
    </span>
  );
}

// A score with a thin bar under it.
export function ScoreMeter({ label, score }) {
  const { color } = scoreLevel(score);
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="text-muted">{label}</span>
        <span className="font-semibold">{score}</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-raised">
        <div className="h-full rounded-full" style={{ width: `${score}%`, background: color }} />
      </div>
    </div>
  );
}

// The big round overall score.
export function ScoreRing({ score, size = 132 }) {
  const { label, color } = scoreLevel(score);
  const r = 52;
  const length = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`Score ${score} out of 100, ${label}`}>
      <svg viewBox="0 0 120 120" className="-rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="var(--raised)" strokeWidth="9" />
        {score > 0 && (
          <circle cx="60" cy="60" r={r} fill="none" stroke={color} strokeWidth="9" strokeLinecap="round"
            strokeDasharray={`${(score / 100) * length} ${length}`} />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-semibold leading-none">{score}</span>
        <span className="mt-1 text-xs text-muted">{label}</span>
      </div>
    </div>
  );
}

// Horizontal bars: [{ key, label, value, color?, hint? }]
export function BarList({ items }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i.key} title={i.hint}>
          <div className="mb-1 flex justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">{i.label}</span>
            <span className="font-medium tabular-nums">{i.value}</span>
          </div>
          <div className="h-2 rounded-r bg-raised">
            {i.value > 0 && <div className="h-full rounded-r" style={{ width: `${(i.value / max) * 100}%`, background: i.color || 'var(--series-1)' }} />}
          </div>
        </li>
      ))}
    </ul>
  );
}

// An on/off switch (a real checkbox underneath, so keyboards and screen readers work).
export function Toggle({ checked, onChange, label, hint }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span className="relative mt-0.5 h-5 w-9 shrink-0 rounded-full border border-line bg-raised transition-colors
        after:absolute after:left-0.5 after:top-0.5 after:h-3.5 after:w-3.5 after:rounded-full after:bg-muted after:transition-transform
        peer-checked:bg-[#2370cd] peer-checked:after:translate-x-4 peer-checked:after:bg-white peer-focus-visible:outline-2 peer-focus-visible:outline-accent" />
      <span>
        <span className="text-sm font-medium">{label}</span>
        {hint && <span className="block text-sm text-muted">{hint}</span>}
      </span>
    </label>
  );
}

export function NumberField({ label, unit, value, onChange, ...props }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <span className="mt-1 flex items-center gap-2">
        <input type="number" value={value} onChange={(e) => onChange(e.target.value)} className="input" {...props} />
        {unit && <span className="whitespace-nowrap text-sm text-muted">{unit}</span>}
      </span>
    </label>
  );
}

export function CodeBlock({ children }) {
  return <pre className="overflow-x-auto rounded-lg border border-line bg-raised p-3 font-mono text-xs leading-relaxed">{children}</pre>;
}
