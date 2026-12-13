import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getScan, listScans } from '../api/scans';
import { getSettings } from '../api/insights';
import { useFetch } from '../hooks/useFetch';
import { formatMoney, formatUnitPrice } from '../utils/format';
import { CostComparison } from '../components/charts';
import Icon from '../components/Icon';
import { Empty, ErrorBox, Loading, PageHeader, Section } from '../components/ui';

// Same formula as the server (services/costService.js):
// (CPU × price + memory × price) × replicas × hours in a month
function monthlyCost({ replicas, cpu, memory }, p) {
  const n = (v) => Math.max(0, Number(v) || 0);
  return (n(cpu) * p.cpuPerCoreHour + n(memory) * p.memoryPerGiBHour) * n(replicas) * p.hoursPerMonth;
}

// The report stores totals for all replicas; the planner edits the size of ONE pod.
function rowsFromScan(scan) {
  return (scan?.cost.breakdown || []).map((b, i) => {
    const perPod = (total) => (b.replicas ? Math.round((total / b.replicas) * 1000) / 1000 : 0);
    const now = { replicas: b.replicas, cpu: perPod(b.cpuCores), memory: perPod(b.memoryGiB) };
    return { id: `scan-${i}`, name: b.name, now, plan: { ...now } };
  });
}

function Cell({ value, onChange, label, step = 'any' }) {
  return <input type="number" min="0" step={step} value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className="input !w-24" />;
}

export default function CostPlanner() {
  const [params, setParams] = useSearchParams();
  const base = useFetch(() => Promise.all([getSettings(), listScans({ limit: 50 })])
    .then(([s, l]) => ({ pricing: s.settings.pricing, scans: l.scans })));
  const scanId = params.get('scan') || base.data?.scans[0]?.id || '';
  const scan = useFetch(() => (scanId ? getScan(scanId) : Promise.resolve(null)), [scanId]);
  const [rows, setRows] = useState([]);

  useEffect(() => setRows(rowsFromScan(scan.data)), [scan.data]);

  const pricing = base.data?.pricing;
  const totals = useMemo(() => {
    if (!pricing) return null;
    const sum = (pick) => rows.reduce((t, r) => t + (r[pick] ? monthlyCost(r[pick], pricing) : 0), 0);
    return { now: sum('now'), plan: sum('plan') };
  }, [rows, pricing]);

  const error = base.error || scan.error;
  if (error) return <ErrorBox message={error} onRetry={base.error ? base.reload : scan.reload} />;
  if (!base.data || (scan.loading && !scan.data)) return <Loading />;

  const edit = (id, field) => (value) =>
    setRows(rows.map((r) => (r.id === id ? { ...r, plan: { ...r.plan, [field]: value } } : r)));
  const rename = (id, name) => setRows(rows.map((r) => (r.id === id ? { ...r, name } : r)));
  const addRow = () => setRows([...rows, { id: crypto.randomUUID?.() ?? String(Math.random()), name: 'new-service', now: null, plan: { replicas: 2, cpu: 0.25, memory: 0.25 } }]);

  const diff = totals.plan - totals.now;

  return (
    <div className="space-y-5">
      <PageHeader title="Cost planner" subtitle="Change replicas, CPU and memory to see what it would cost. Nothing is saved and your YAML is not changed.">
        <button type="button" onClick={() => setRows(rowsFromScan(scan.data))} className="btn">Reset</button>
        <button type="button" onClick={addRow} className="btn">Add workload</button>
      </PageHeader>

      {base.data.scans.length > 0 && (
        <label className="block max-w-lg">
          <span className="label">Start from a scan</span>
          <select value={scanId} onChange={(e) => setParams({ scan: e.target.value })} className="input mt-1">
            {!base.data.scans.some((s) => s.id === scanId) && <option value={scanId}>{scan.data?.title}</option>}
            {base.data.scans.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
        </label>
      )}

      {rows.length === 0 ? (
        <Empty title="Nothing to plan yet">
          <p>{scanId ? 'This scan has no workloads that use CPU or memory.' : 'Scan a file first, or add a workload by hand.'}</p>
          {!scanId && <Link to="/scans/new" className="btn-primary mt-5">New scan</Link>}
        </Empty>
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-3">
            <div className="card p-5"><p className="text-sm text-muted">Now, per month</p><p className="mt-1 text-2xl font-semibold">{formatMoney(totals.now)}</p></div>
            <div className="card p-5"><p className="text-sm text-muted">Planned, per month</p><p className="mt-1 text-2xl font-semibold">{formatMoney(totals.plan)}</p></div>
            <div className="card p-5">
              <p className="text-sm text-muted">Difference per year</p>
              <p className="mt-1 text-2xl font-semibold">{formatMoney(Math.abs(diff * 12))}</p>
              <p className={`text-sm ${Math.abs(diff) < 0.005 ? 'text-muted' : diff < 0 ? 'text-good-ink' : 'text-bad-ink'}`}>{Math.abs(diff) < 0.005 ? 'No change' : diff < 0 ? 'less than now' : 'more than now'}</p>
            </div>
          </div>

          {scan.data?.cost.incomplete && (
            <p className="rounded-lg bg-warn-soft px-4 py-3 text-sm">Some containers in this scan have no requests, so they start at 0. Enter realistic values for a useful estimate.</p>
          )}

          <section className="card overflow-x-auto">
            <table className="table tabular-nums">
              <thead><tr><th>Workload</th><th>Replicas</th><th>CPU cores per pod</th><th>Memory per pod (GiB)</th><th>Now</th><th>Planned</th><th /></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="[&>td]:!align-middle">
                    <td className="font-medium">{r.now ? r.name : <input value={r.name} onChange={(e) => rename(r.id, e.target.value)} aria-label="Workload name" className="input !w-40" />}</td>
                    <td><Cell label={`${r.name} replicas`} step="1" value={r.plan.replicas} onChange={edit(r.id, 'replicas')} /></td>
                    <td><Cell label={`${r.name} CPU`} value={r.plan.cpu} onChange={edit(r.id, 'cpu')} /></td>
                    <td><Cell label={`${r.name} memory`} value={r.plan.memory} onChange={edit(r.id, 'memory')} /></td>
                    <td>{r.now ? formatMoney(monthlyCost(r.now, pricing)) : '—'}</td>
                    <td className="font-semibold">{formatMoney(monthlyCost(r.plan, pricing))}</td>
                    <td><button type="button" aria-label={`Remove ${r.name}`} onClick={() => setRows(rows.filter((x) => x.id !== r.id))} className="rounded-lg p-1.5 text-muted hover:bg-raised"><Icon name="cross" className="h-4 w-4" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <Section title="Monthly cost by workload">
            <CostComparison data={rows.map((r) => ({ name: r.name, now: r.now ? monthlyCost(r.now, pricing) : 0, planned: monthlyCost(r.plan, pricing) }))} />
          </Section>
        </>
      )}

      <p className="text-sm text-muted">
        Illustrative estimate at {formatUnitPrice(pricing.cpuPerCoreHour)} per core-hour and {formatUnitPrice(pricing.memoryPerGiBHour)} per GiB-hour.{' '}
        <Link to="/settings" className="link">Use your own prices</Link>
      </p>
    </div>
  );
}
