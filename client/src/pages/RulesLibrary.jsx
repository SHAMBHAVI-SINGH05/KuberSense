import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getRules } from '../api/insights';
import { useFetch } from '../hooks/useFetch';
import { CATEGORIES } from '../utils/format';
import SeverityBadge from '../components/SeverityBadge';
import { CodeBlock, ErrorBox, Loading, PageHeader } from '../components/ui';

export default function RulesLibrary() {
  const { data: rules, error, reload } = useFetch(getRules);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');

  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!rules) return <Loading />;

  const text = search.trim().toLowerCase();
  const visible = rules.filter((r) =>
    (category === 'All' || r.category === category) &&
    `${r.id} ${r.title} ${r.impact} ${r.recommendation}`.toLowerCase().includes(text));

  return (
    <div className="space-y-5">
      <PageHeader title="Rules library" subtitle={`The ${rules.length} checks KubeSense runs, why each one matters, and how to write it correctly.`}>
        <Link to="/policies" className="btn">Edit policies</Link>
      </PageHeader>

      <div className="flex flex-wrap gap-2">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search rules" aria-label="Search rules" className="input min-w-56 flex-1" />
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category" className="input !w-auto">
          <option value="All">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>

      {visible.length === 0 && <p className="py-10 text-center text-sm text-muted">No rules match your search.</p>}
      <ul className="space-y-3">
        {visible.map((r) => (
          <li key={r.id}>
            <details className="card">
              <summary className="flex cursor-pointer flex-wrap items-center gap-3 rounded-xl px-5 py-4 hover:bg-raised">
                <span className="w-20 font-mono text-xs text-muted">{r.id}</span>
                <span className="text-sm font-medium">{r.title}</span>
                {!r.enabled && <span className="rounded-md bg-warn-soft px-2 py-0.5 text-xs font-medium">Switched off</span>}
                <span className="ml-auto flex items-center gap-3"><span className="text-xs text-muted">{r.category}</span><SeverityBadge severity={r.severity} /></span>
              </summary>
              <div className="space-y-4 border-t border-line px-5 py-4 text-sm leading-relaxed">
                <p><span className="font-medium">Why it matters: </span>{r.impact}</p>
                <p><span className="font-medium">How to fix: </span>{r.recommendation}</p>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="min-w-0"><p className="mb-1 font-medium text-bad-ink">Reported</p><CodeBlock>{r.example.bad}</CodeBlock></div>
                  <div className="min-w-0"><p className="mb-1 font-medium text-good-ink">Better</p><CodeBlock>{r.example.good}</CodeBlock></div>
                </div>
                <p className="text-xs text-muted">Checks {r.appliesTo.join(', ')}. Severity can change with context.</p>
              </div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
