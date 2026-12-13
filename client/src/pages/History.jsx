import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { listScans, deleteScan } from '../api/scans';
import { useFetch } from '../hooks/useFetch';
import { useUi } from '../context/UiContext';
import { getErrorMessage } from '../utils/apiError';
import { SEVERITIES, formatDate, formatMoney } from '../utils/format';
import { Empty, ErrorBox, GateBadge, Loading, PageHeader, SeverityCounts } from '../components/ui';

const SCORE_FILTERS = {
  '': {}, good: { minScore: 75 }, fair: { minScore: 50, maxScore: 74 }, poor: { maxScore: 49 },
};

export default function History() {
  const navigate = useNavigate();
  const { toast } = useUi();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState({ search: '', severity: '', score: '', page: 1 });
  const [selected, setSelected] = useState([]); // up to two scans, to compare

  // Wait until the user stops typing for 300 ms before searching (fewer requests).
  useEffect(() => {
    const t = setTimeout(() => setQuery((q) => (q.search === search ? q : { ...q, search, page: 1 })), 300);
    return () => clearTimeout(t);
  }, [search]);

  const { data, error, loading, reload } = useFetch(
    () => listScans({ search: query.search, severity: query.severity, ...SCORE_FILTERS[query.score], page: query.page, limit: 10 }),
    [query],
  );
  const setFilter = (key) => (e) => setQuery({ ...query, [key]: e.target.value, page: 1 });
  const isFiltered = query.search || query.severity || query.score;

  function toggle(scan) {
    setSelected((list) => (list.some((s) => s.id === scan.id) ? list.filter((s) => s.id !== scan.id) : [...list, scan].slice(-2)));
  }

  function onCompare() {
    const [older, newer] = [...selected].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    navigate(`/compare?base=${older.id}&target=${newer.id}`);
  }

  async function onDelete(scan) {
    if (!window.confirm(`Delete "${scan.title}"? This cannot be undone.`)) return;
    try {
      await deleteScan(scan.id);
      setSelected((list) => list.filter((s) => s.id !== scan.id));
      toast('Scan deleted');
      // Deleting the only row of the last page: step back one page.
      if (data.scans.length === 1 && query.page > 1) setQuery({ ...query, page: query.page - 1 });
      else reload();
    } catch (err) {
      toast(getErrorMessage(err), 'error');
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Scan history" subtitle="Tick two scans to compare them.">
        <button type="button" disabled={selected.length !== 2} onClick={onCompare} className="btn">Compare selected ({selected.length}/2)</button>
        <Link to="/scans/new" className="btn-primary">New scan</Link>
      </PageHeader>

      <div className="flex flex-wrap gap-2">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by title" aria-label="Search by title" className="input min-w-48 flex-1" />
        <select value={query.severity} onChange={setFilter('severity')} aria-label="Severity" className="input !w-auto">
          <option value="">Any severity</option>
          {SEVERITIES.map((s) => <option key={s} value={s}>Has {s.toLowerCase()} issues</option>)}
        </select>
        <select value={query.score} onChange={setFilter('score')} aria-label="Score" className="input !w-auto">
          <option value="">Any score</option>
          <option value="good">75 and above</option>
          <option value="fair">50 to 74</option>
          <option value="poor">Below 50</option>
        </select>
      </div>

      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}

      {data?.scans.length === 0 && (
        <Empty title={isFiltered ? 'No scans match these filters' : 'No scans yet'}>
          <p>{isFiltered ? 'Try another search or clear a filter.' : 'Your saved reports will appear here.'}</p>
        </Empty>
      )}

      {data?.scans.length > 0 && (
        <div className={`card overflow-x-auto ${loading ? 'opacity-60' : ''}`}>
          <table className="table">
            <thead><tr><th /><th className="!pl-0">Title</th><th>Score</th><th>Issues</th><th>Gate</th><th>Cost / month</th><th>Scanned</th><th /></tr></thead>
            <tbody>
              {data.scans.map((s) => (
                <tr key={s.id}>
                  <td><input type="checkbox" aria-label={`Select ${s.title}`} checked={selected.some((x) => x.id === s.id)} onChange={() => toggle(s)} className="h-4 w-4 accent-[#2370cd]" /></td>
                  <td className="!pl-0"><Link to={`/scans/${s.id}`} className="link">{s.title}</Link></td>
                  <td className="font-semibold tabular-nums">{s.scores.overall}</td>
                  <td><SeverityCounts counts={s.severityCounts} /></td>
                  <td><GateBadge gate={s.gate} /></td>
                  <td className="tabular-nums">{formatMoney(s.cost?.monthlyCost, s.cost?.currency)}</td>
                  <td className="whitespace-nowrap text-muted">{formatDate(s.createdAt)}</td>
                  <td><button type="button" onClick={() => onDelete(s)} className="text-bad-ink hover:underline">Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data?.totalPages > 1 && (
        <div className="flex items-center gap-3 text-sm">
          <button type="button" disabled={query.page <= 1} onClick={() => setQuery({ ...query, page: query.page - 1 })} className="btn">Previous</button>
          <span className="text-muted">Page {data.page} of {data.totalPages}</span>
          <button type="button" disabled={query.page >= data.totalPages} onClick={() => setQuery({ ...query, page: query.page + 1 })} className="btn">Next</button>
        </div>
      )}
    </div>
  );
}
