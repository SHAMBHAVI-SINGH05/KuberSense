import { Link, useSearchParams } from 'react-router-dom';
import { listScans } from '../api/scans';
import { compareScans } from '../api/insights';
import { useFetch } from '../hooks/useFetch';
import { formatDate, formatDelta, formatMoney } from '../utils/format';
import SeverityBadge from '../components/SeverityBadge';
import { Empty, ErrorBox, GateBadge, Loading, PageHeader, Section } from '../components/ui';

function ScanPicker({ label, value, onChange, scans }) {
  return (
    <label className="min-w-56 flex-1">
      <span className="label">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="input mt-1">
        <option value="">Choose a scan</option>
        {value && !scans.some((s) => s.id === value) && <option value={value}>Older scan</option>}
        {scans.map((s) => <option key={s.id} value={s.id}>{s.title} (score {s.scores.overall}, {formatDate(s.createdAt)})</option>)}
      </select>
    </label>
  );
}

// A change with words, so "up" and "down" never depend on colour alone.
function Change({ value, text, goodWhenPositive = true }) {
  if (value === 0) return <span className="text-muted">No change</span>;
  const good = value > 0 === goodWhenPositive;
  return <span className={good ? 'text-good-ink' : 'text-bad-ink'}>{text} {good ? '(better)' : '(worse)'}</span>;
}

function IssueList({ title, hint, findings, empty }) {
  return (
    <Section title={`${title} (${findings.length})`} hint={hint}>
      {findings.length === 0 ? <p className="text-sm text-muted">{empty}</p> : (
        <ul className="divide-y divide-line">
          {findings.map((f) => (
            <li key={f.id} className="flex gap-3 py-2.5 text-sm">
              <SeverityBadge severity={f.severity} />
              <div className="min-w-0">
                <p className="font-medium">{f.title}</p>
                <p className="text-muted">{f.description}</p>
                <p className="text-xs text-muted">{f.ruleId}, {f.resourceKind}/{f.resourceName}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

const ROWS = [['overall', 'Overall score'], ['security', 'Security'], ['reliability', 'Reliability'], ['cost', 'Cost efficiency']];

export default function Compare() {
  // The choice is kept in the URL, so a comparison can be bookmarked or reloaded.
  const [params, setParams] = useSearchParams();
  const base = params.get('base') || '';
  const target = params.get('target') || '';
  const choose = (key) => (value) => setParams({ base, target, [key]: value });

  const scans = useFetch(() => listScans({ limit: 50 }).then((d) => d.scans));
  const ready = base && target && base !== target;
  const result = useFetch(() => (ready ? compareScans(base, target) : Promise.resolve(null)), [base, target]);
  const d = ready ? result.data : null;

  if (scans.error) return <ErrorBox message={scans.error} onRetry={scans.reload} />;
  if (!scans.data) return <Loading />;

  return (
    <div className="space-y-5">
      <PageHeader title="Compare scans" subtitle="See what was fixed and what got worse between two versions of a configuration." />

      {scans.data.length < 2 ? (
        <Empty title="You need two scans to compare">
          <p>Scan a file, change it, then scan it again. Saving a result from Fix Studio also creates a second scan.</p>
          <Link to="/scans/new" className="btn-primary mt-5">New scan</Link>
        </Empty>
      ) : (
        <div className="card flex flex-wrap items-end gap-3 p-5">
          <ScanPicker label="Before" value={base} onChange={choose('base')} scans={scans.data} />
          <ScanPicker label="After" value={target} onChange={choose('target')} scans={scans.data} />
          <button type="button" className="btn" onClick={() => setParams({ base: target, target: base })}>Swap</button>
        </div>
      )}

      {base && base === target && <ErrorBox message="Choose two different scans." />}
      {ready && result.error && <ErrorBox message={result.error} onRetry={result.reload} />}
      {ready && result.loading && !d && <Loading label="Comparing…" />}

      {d && (
        <>
          <section className="card overflow-x-auto">
            <table className="table tabular-nums">
              <thead>
                <tr>
                  <th />
                  <th><Link to={`/scans/${d.base.id}`} className="link">{d.base.title}</Link></th>
                  <th><Link to={`/scans/${d.target.id}`} className="link">{d.target.title}</Link></th>
                  <th>Change</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map(([key, label]) => (
                  <tr key={key} className={key === 'overall' ? 'font-semibold' : ''}>
                    <td>{label}</td><td>{d.base.scores[key]}</td><td>{d.target.scores[key]}</td>
                    <td><Change value={d.scoreDelta[key]} text={formatDelta(d.scoreDelta[key])} /></td>
                  </tr>
                ))}
                <tr>
                  <td>Estimated cost / month</td>
                  <td>{formatMoney(d.base.cost.monthlyCost)}</td><td>{formatMoney(d.target.cost.monthlyCost)}</td>
                  <td className="text-muted">{d.costDelta === 0 ? 'No change' : `${d.costDelta > 0 ? '+' : '−'}${formatMoney(Math.abs(d.costDelta))}`}</td>
                </tr>
                <tr><td>Deploy gate</td><td><GateBadge gate={d.base.gate} /></td><td><GateBadge gate={d.target.gate} /></td><td /></tr>
              </tbody>
            </table>
          </section>
          {(d.base.cost.incomplete || d.target.cost.incomplete) && (
            <p className="text-sm text-muted">At least one cost is incomplete because some containers have no resource requests, so a higher cost may only mean better data.</p>
          )}
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <IssueList title="Fixed" hint="In the first scan, gone in the second" findings={d.fixed} empty="Nothing was fixed." />
            <IssueList title="New" hint="Only in the second scan" findings={d.introduced} empty="No new issues." />
          </div>
          <IssueList title="Still open" hint="In both scans" findings={d.unchanged} empty="Nothing is left open from the first scan." />
        </>
      )}
    </div>
  );
}
