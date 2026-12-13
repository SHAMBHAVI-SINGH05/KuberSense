import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getScan, deleteScan } from '../api/scans';
import { useFetch } from '../hooks/useFetch';
import { useUi } from '../context/UiContext';
import { getErrorMessage } from '../utils/apiError';
import { CATEGORIES, SEVERITIES, formatDate } from '../utils/format';
import ScoreCards from '../components/ScoreCards';
import CostPanel from '../components/CostPanel';
import AiSummaryPanel from '../components/AiSummaryPanel';
import AskAi from '../components/AskAi';
import FindingCard from '../components/FindingCard';
import YamlEditor from '../components/YamlEditor';
import Icon from '../components/Icon';
import { ErrorBox, Loading, PageHeader } from '../components/ui';

const NO_FILTER = { category: 'All', severity: 'All', rule: '' };

function Notices({ scan }) {
  const notices = [
    scan.unsupported.length > 0 && `Not scanned (unsupported kind): ${scan.unsupported.map((u) => `${u.kind}/${u.name}`).join(', ')}`,
    ...scan.warnings.map((w) => `Line ${w.line}: ${w.message}`),
    scan.maskedSecretCount > 0 && `${scan.maskedSecretCount} possible secret value(s) were hidden and not stored.`,
    scan.disabledRules?.length > 0 && `Skipped because of your policy: ${scan.disabledRules.join(', ')}`,
  ].filter(Boolean);
  if (notices.length === 0) return null;
  return <ul className="space-y-1 rounded-lg bg-warn-soft px-4 py-3 text-sm">{notices.map((n, i) => <li key={i}>{n}</li>)}</ul>;
}

export default function ScanReport() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useUi();
  const { data: scan, error, reload, setData } = useFetch(() => getScan(id), [id]);
  const yamlRef = useRef(null);
  const yamlSectionRef = useRef(null);
  const findingsRef = useRef(null);
  const [filter, setFilter] = useState(NO_FILTER);

  // Findings that pass the filters, grouped by category.
  const grouped = useMemo(() => {
    const visible = (scan?.findings || []).filter((f) =>
      (filter.category === 'All' || f.category === filter.category) &&
      (filter.severity === 'All' || f.severity === filter.severity) &&
      (!filter.rule || f.ruleId === filter.rule));
    return CATEGORIES
      .map((c) => ({
        category: c,
        findings: visible.filter((f) => f.category === c)
          .sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity)),
      }))
      .filter((g) => g.findings.length > 0);
  }, [scan, filter]);

  async function onDelete() {
    if (!window.confirm('Delete this scan? This cannot be undone.')) return;
    try {
      await deleteScan(id);
      toast('Scan deleted');
      navigate('/history', { replace: true });
    } catch (err) {
      toast(getErrorMessage(err), 'error');
    }
  }

  function showLine(line) {
    yamlSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => yamlRef.current?.goToLine(line), 300);
  }

  function showRule(rule) {
    setFilter({ ...NO_FILTER, rule });
    findingsRef.current?.scrollIntoView({ behavior: 'smooth' });
  }

  if (error) return <div className="space-y-3"><ErrorBox message={error} onRetry={reload} /><Link to="/history" className="link text-sm">Back to history</Link></div>;
  if (!scan || scan.id !== id) return <Loading label="Loading report…" />;

  const fixCount = scan.findings.filter((f) => f.autoFixAvailable).length;
  const shownCount = grouped.reduce((n, g) => n + g.findings.length, 0);
  const isFiltered = filter.category !== 'All' || filter.severity !== 'All' || filter.rule;

  return (
    <div className="space-y-5">
      <PageHeader title={scan.title}
        subtitle={`${formatDate(scan.createdAt)}. ${scan.resources.map((r) => `${r.kind}/${r.name}`).join(', ')}`}>
        <button type="button" onClick={onDelete} className="btn-danger">Delete</button>
        <button type="button" onClick={() => window.print()} className="btn">Export PDF</button>
        <Link to={`/scans/${id}/fix`} className="btn-primary">
          <Icon name="fix" className="h-4 w-4" /> Fix Studio{fixCount > 0 ? ` (${fixCount})` : ''}
        </Link>
      </PageHeader>

      <Notices scan={scan} />
      <ScoreCards scan={scan} />

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <AiSummaryPanel scan={scan} onSummary={(summary) => setData({ ...scan, ai: { ...scan.ai, summary } })} />
        <CostPanel cost={scan.cost} scanId={id} />
      </div>

      <section ref={findingsRef} className="scroll-mt-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-lg font-semibold">Findings ({isFiltered ? `${shownCount} of ` : ''}{scan.findings.length})</h2>
          {filter.rule && <span className="text-sm text-muted">Showing {filter.rule}</span>}
          {isFiltered && <button type="button" onClick={() => setFilter(NO_FILTER)} className="link no-print px-2 text-sm">Clear filters</button>}
          <select value={filter.category} onChange={(e) => setFilter({ ...filter, category: e.target.value })} aria-label="Category" className="input no-print !w-auto">
            <option value="All">All categories</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select value={filter.severity} onChange={(e) => setFilter({ ...filter, severity: e.target.value })} aria-label="Severity" className="input no-print !w-auto">
            <option value="All">All severities</option>
            {SEVERITIES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>

        {scan.findings.length === 0 && <p className="card p-6 text-sm text-good-ink">No issues found by the rules that ran.</p>}
        {scan.findings.length > 0 && grouped.length === 0 && <p className="card p-6 text-sm text-muted">No findings match these filters.</p>}
        {grouped.map((g) => (
          <div key={g.category}>
            <h3 className="mb-2 text-sm font-medium text-muted">{g.category} ({g.findings.length})</h3>
            <ul className="space-y-2">
              {g.findings.map((f) => <FindingCard key={f.id} scanId={scan.id} finding={f} onShowLine={showLine} />)}
            </ul>
          </div>
        ))}
      </section>

      {scan.findings.length > 0 && <AskAi scanId={scan.id} onRule={showRule} />}

      <section ref={yamlSectionRef} className="no-print scroll-mt-4">
        <h2 className="text-lg font-semibold">Scanned YAML</h2>
        <p className="mb-2 text-sm text-muted">Read only, with possible secrets hidden</p>
        <YamlEditor ref={yamlRef} value={scan.yaml} readOnly height="360px" />
      </section>
    </div>
  );
}
