import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { createScan, getScan } from '../api/scans';
import { getFixes, previewFixes } from '../api/insights';
import { useFetch } from '../hooks/useFetch';
import { useUi } from '../context/UiContext';
import { getErrorMessage } from '../utils/apiError';
import { downloadText, formatDelta, formatMoney } from '../utils/format';
import DiffView from '../components/DiffView';
import SeverityBadge from '../components/SeverityBadge';
import { Empty, ErrorBox, GateBadge, Loading, PageHeader, Section } from '../components/ui';

function BeforeAfter({ label, before, after, delta }) {
  return (
    <div>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-xl font-semibold">
        <span className="text-muted">{before}</span> <span className="text-muted">→</span> {after}
        {delta && <span className="ml-2 text-sm font-medium text-muted">{delta}</span>}
      </p>
    </div>
  );
}

export default function FixStudio() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useUi();
  const { data, error, loading, reload } = useFetch(
    () => Promise.all([getScan(id), getFixes(id)]).then(([scan, fixes]) => ({ scan, ...fixes })), [id],
  );

  const [selected, setSelected] = useState(new Set());
  const [preview, setPreview] = useState(null);
  const [previewError, setPreviewError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);

  // Safe fixes start selected; "review" fixes are always the user's choice.
  useEffect(() => {
    if (data) setSelected(new Set(data.fixable.filter((f) => f.level === 'safe').map((f) => f.findingId)));
  }, [data]);

  // Ask the server for a new preview whenever the selection changes.
  useEffect(() => {
    setPreviewError('');
    if (selected.size === 0) {
      setPreview(null);
      setBusy(false);
      return undefined;
    }
    let current = true;
    setBusy(true);
    const timer = setTimeout(() => {
      previewFixes(id, [...selected])
        .then((p) => current && setPreview(p))
        .catch((err) => {
          if (!current) return;
          setPreview(null);
          setPreviewError(getErrorMessage(err));
        })
        .finally(() => current && setBusy(false));
    }, 250);
    return () => { current = false; clearTimeout(timer); };
  }, [id, selected]);

  function toggle(findingId) {
    const next = new Set(selected);
    if (next.has(findingId)) next.delete(findingId);
    else next.add(findingId);
    setSelected(next);
  }

  async function onSave() {
    setSaving(true);
    try {
      const title = `${data.scan.title.replace(/ \(fixed\)$/, '').slice(0, 110)} (fixed)`;
      const saved = await createScan({ yaml: preview.after, title, source: 'fix' });
      toast('Saved as a new scan');
      navigate(`/compare?base=${id}&target=${saved.id}`);
    } catch (err) {
      toast(getErrorMessage(err), 'error');
      setSaving(false);
    }
  }

  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (loading && !data) return <Loading />;

  const { scan, fixable, manual } = data;
  const b = preview?.beforeResult;
  const a = preview?.afterResult;

  return (
    <div className="space-y-5">
      <PageHeader title="Fix Studio" subtitle={<>Choose fixes for <Link to={`/scans/${id}`} className="link">{scan.title}</Link>. Your original scan is never changed.</>}>
        <button type="button" disabled={!preview || busy} onClick={() => downloadText('fixed.yaml', preview.after)} className="btn">Download YAML</button>
        <button type="button" disabled={!preview || busy || saving} onClick={onSave} className="btn-primary">{saving ? 'Saving…' : 'Save as new scan'}</button>
      </PageHeader>

      {scan.maskedSecretCount > 0 && (
        <p className="rounded-lg bg-warn-soft px-4 py-3 text-sm">
          KubeSense never stores secret values, so any that remain appear as ******** in the download. Replace them before you deploy.
        </p>
      )}

      {fixable.length === 0 ? (
        <Empty title="No automatic fixes for this scan">
          <p>{manual.length > 0 ? 'The remaining issues need information only you have. They are listed below.' : 'There is nothing to fix.'}</p>
        </Empty>
      ) : (
        <Section title="Available fixes" hint={`${selected.size} of ${fixable.length} selected`}
          action={(
            <button type="button" className="link text-sm"
              onClick={() => setSelected(new Set(selected.size === fixable.length ? [] : fixable.map((f) => f.findingId)))}>
              {selected.size === fixable.length ? 'Clear all' : 'Select all'}
            </button>
          )}>
          <ul className="divide-y divide-line">
            {fixable.map((f) => (
              <li key={f.findingId}>
                <label className="flex cursor-pointer gap-3 py-3">
                  <input type="checkbox" checked={selected.has(f.findingId)} onChange={() => toggle(f.findingId)} className="mt-1 h-4 w-4 accent-[#2370cd]" />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-medium">{f.change}</span>
                      <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${f.level === 'safe' ? 'bg-good-soft text-good-ink' : 'bg-warn-soft'}`}>
                        {f.level === 'safe' ? 'Low risk' : 'Check first'}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-sm text-muted">{f.note}</span>
                    <span className="mt-1 block text-xs text-muted">{f.ruleId}, {f.resource}{f.container ? `, ${f.container}` : ''}</span>
                  </span>
                  <span><SeverityBadge severity={f.severity} /></span>
                </label>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {previewError && <ErrorBox message={previewError} />}
      {preview && (
        <div className={busy ? 'space-y-5 opacity-60' : 'space-y-5'}>
          <Section title="Result" hint="Measured by scanning the changed YAML again">
            <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
              <BeforeAfter label="Overall score" before={b.scores.overall} after={a.scores.overall} delta={formatDelta(a.scores.overall - b.scores.overall)} />
              <BeforeAfter label="Issues" before={b.findingCount} after={a.findingCount} />
              <BeforeAfter label="Estimated cost / month" before={formatMoney(b.cost.monthlyCost)} after={formatMoney(a.cost.monthlyCost)} />
              <BeforeAfter label="Deploy gate" before={<GateBadge gate={b.gate} />} after={<GateBadge gate={a.gate} />} />
            </div>
          </Section>
          <Section title="Changes"><DiffView before={preview.before} after={preview.after} /></Section>
        </div>
      )}

      {manual.length > 0 && (
        <Section title="Needs your decision" hint="KubeSense doesn't guess these values">
          <ul className="divide-y divide-line">
            {manual.map((m) => (
              <li key={m.findingId} className="flex flex-wrap gap-3 py-3 text-sm">
                <SeverityBadge severity={m.severity} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{m.title} <span className="font-normal text-muted">in {m.container || m.resource}, line {m.line}</span></p>
                  <p>{m.reason}</p>
                  <p className="text-muted">{m.recommendation}</p>
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
