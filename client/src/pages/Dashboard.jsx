import { Link } from 'react-router-dom';
import { getDashboard } from '../api/insights';
import { useAuth } from '../hooks/useAuth';
import { useFetch } from '../hooks/useFetch';
import { SEVERITIES, SEVERITY_COLOR, formatDate } from '../utils/format';
import { ScoreTrend } from '../components/charts';
import { BarList, Empty, ErrorBox, GateBadge, Loading, PageHeader, ScoreMeter, ScoreRing, Section, SeverityCounts } from '../components/ui';

export default function Dashboard() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useFetch(getDashboard);

  const newScan = <Link to="/scans/new" className="btn-primary">New scan</Link>;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (loading && !data) return <Loading />;

  if (data.totalScans === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title={`Welcome, ${user.name}`} />
        <Empty title="Run your first scan">
          <p>Paste a Kubernetes file, or use the built-in example, to see its score, risks and estimated cost.</p>
          <div className="mt-5">{newScan}</div>
        </Empty>
      </div>
    );
  }

  const { averages, severityTotals, gate, trend, recent, topRules } = data;
  return (
    <div className="space-y-5">
      <PageHeader title="Dashboard" subtitle={`Based on ${data.totalScans} saved scan${data.totalScans === 1 ? '' : 's'}`}>{newScan}</PageHeader>

      <div className="grid gap-5 lg:grid-cols-[2fr_3fr]">
        <Section title="Average health">
          <div className="flex flex-wrap items-center gap-6">
            <ScoreRing score={averages.overall} />
            <div className="min-w-40 flex-1 space-y-3">
              <ScoreMeter label="Security" score={averages.security} />
              <ScoreMeter label="Reliability" score={averages.reliability} />
              <ScoreMeter label="Cost efficiency" score={averages.cost} />
            </div>
          </div>
          {gate.checked > 0 && (
            <p className="mt-5 border-t border-line pt-4 text-sm text-muted">
              <span className="font-semibold text-ink">{gate.passed} of {gate.checked}</span> scans passed the deploy gate
            </p>
          )}
        </Section>

        <Section title="Score over time" hint={`Overall score, last ${trend.length} scan${trend.length === 1 ? '' : 's'}`}>
          <ScoreTrend data={trend} />
        </Section>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="Issues by severity" hint="Across all saved scans">
          <BarList items={SEVERITIES.map((s) => ({ key: s, label: s, value: severityTotals[s], color: SEVERITY_COLOR[s] }))} />
        </Section>
        <Section title="Most common problems" hint="Number of findings per rule" action={<Link to="/rules" className="link text-sm">Rules library</Link>}>
          {topRules.length === 0
            ? <p className="text-sm text-muted">No problems found in any scan.</p>
            : <BarList items={topRules.map((r) => ({ key: r.ruleId, label: r.title, value: r.count, hint: `${r.ruleId}, ${r.category}` }))} />}
        </Section>
      </div>

      <section className="card overflow-x-auto">
        <div className="flex items-center px-5 pt-5">
          <h2 className="font-semibold">Recent scans</h2>
          <Link to="/history" className="link ml-auto text-sm">See all</Link>
        </div>
        <table className="table mt-2">
          <thead><tr><th>Name</th><th>Score</th><th>Issues</th><th>Gate</th><th>Scanned</th></tr></thead>
          <tbody>
            {recent.map((s) => (
              <tr key={s.id}>
                <td><Link to={`/scans/${s.id}`} className="link">{s.title}</Link></td>
                <td className="font-semibold tabular-nums">{s.scores.overall}</td>
                <td><SeverityCounts counts={s.severityCounts} /></td>
                <td><GateBadge gate={s.gate} /></td>
                <td className="whitespace-nowrap text-muted">{formatDate(s.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
