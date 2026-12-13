import { useState } from 'react';
import { generateSummary } from '../api/scans';
import { getErrorMessage } from '../utils/apiError';
import { formatDate } from '../utils/format';
import { ErrorBox, Section } from './ui';

// Shows the stored AI summary (if any) and lets the user (re)generate it.
// AI text is shown as plain text — React escapes it, so it can't inject HTML.
export default function AiSummaryPanel({ scan, onSummary }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const summary = scan.ai?.summary?.summary ? scan.ai.summary : null;

  async function onGenerate() {
    setBusy(true);
    setError('');
    try {
      onSummary(await generateSummary(scan.id));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title="AI summary" hint="Written by AI from the findings below"
      action={(
        <button type="button" onClick={onGenerate} disabled={busy || scan.findings.length === 0} className="btn no-print">
          {busy ? 'Writing…' : summary ? 'Rewrite' : 'Write summary'}
        </button>
      )}>
      {error && <ErrorBox message={error} />}
      {!summary && !error && (
        <p className="text-sm text-muted">
          {scan.findings.length === 0
            ? 'There are no findings to summarise.'
            : 'Get a short, plain-language overview: the biggest risks and what to do first.'}
        </p>
      )}
      {summary && (
        <div className="space-y-3 text-sm leading-relaxed">
          <p>{summary.summary}</p>
          {summary.topRisks?.length > 0 && (
            <div>
              <p className="font-medium">Top risks</p>
              <ul className="ml-5 list-disc">{summary.topRisks.map((r, i) => <li key={i}>{r}</li>)}</ul>
            </div>
          )}
          {summary.nextSteps?.length > 0 && (
            <div>
              <p className="font-medium">Next steps</p>
              <ol className="ml-5 list-decimal">{summary.nextSteps.map((s, i) => <li key={i}>{s}</li>)}</ol>
            </div>
          )}
          <p className="text-xs text-muted">{formatDate(summary.generatedAt)}, {summary.model}. Scores and findings come from the rules engine, not the AI.</p>
        </div>
      )}
    </Section>
  );
}
