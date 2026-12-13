import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getWorkloads } from '../api/insights';
import { useFetch } from '../hooks/useFetch';
import { formatDate, formatMoney, scoreLevel } from '../utils/format';
import { Sparkline } from '../components/charts';
import { Empty, ErrorBox, Loading, PageHeader, SeverityCounts } from '../components/ui';

export default function Workloads() {
  const { data, error, loading, reload } = useFetch(getWorkloads);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('score');

  const rows = useMemo(() => {
    const text = search.trim().toLowerCase();
    const list = (data || []).filter((w) => `${w.kind} ${w.namespace} ${w.name}`.toLowerCase().includes(text));
    const by = {
      score: (a, b) => a.scores.overall - b.scores.overall,
      cost: (a, b) => (b.monthlyCost ?? 0) - (a.monthlyCost ?? 0),
      name: (a, b) => a.name.localeCompare(b.name),
    };
    return [...list].sort(by[sort]);
  }, [data, search, sort]);

  return (
    <div className="space-y-5">
      <PageHeader title="Workloads" subtitle="Every Deployment, StatefulSet and Pod you have scanned, shown as it was in its latest scan." />
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}

      {data?.length === 0 && (
        <Empty title="No workloads yet">
          <p>They appear here after you scan a file that contains one.</p>
          <Link to="/scans/new" className="btn-primary mt-5">New scan</Link>
        </Empty>
      )}

      {data?.length > 0 && (
        <>
          <div className="flex flex-wrap gap-2">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, kind or namespace" aria-label="Search workloads" className="input min-w-56 flex-1" />
            <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort by" className="input !w-auto">
              <option value="score">Lowest score first</option>
              <option value="cost">Highest cost first</option>
              <option value="name">Name</option>
            </select>
          </div>
          <div className="card overflow-x-auto">
            <table className="table">
              <thead><tr><th>Workload</th><th>Score</th><th>Score history</th><th>Open issues</th><th>Replicas</th><th>Cost / month</th><th>Latest scan</th></tr></thead>
              <tbody>
                {rows.map((w) => (
                  <tr key={w.key}>
                    <td><p className="font-medium">{w.name}</p><p className="text-xs text-muted">{w.kind} in {w.namespace}</p></td>
                    <td className="whitespace-nowrap">
                      <span className="inline-flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full" style={{ background: scoreLevel(w.scores.overall).color }} />
                        <span className="font-semibold tabular-nums">{w.scores.overall}</span>
                        <span className="text-muted">{scoreLevel(w.scores.overall).label}</span>
                      </span>
                    </td>
                    <td><Sparkline values={w.history.map((h) => h.score)} /></td>
                    <td><SeverityCounts counts={w.severityCounts} /></td>
                    <td className="tabular-nums">{w.replicas ?? '—'}</td>
                    <td className="tabular-nums">{w.monthlyCost === null ? '—' : formatMoney(w.monthlyCost)}</td>
                    <td><Link to={`/scans/${w.scanId}`} className="link">{w.scanTitle}</Link><p className="whitespace-nowrap text-xs text-muted">{formatDate(w.lastScanned)}</p></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length === 0 && <p className="border-t border-line p-6 text-center text-sm text-muted">No workloads match your search.</p>}
          </div>
        </>
      )}
    </div>
  );
}
