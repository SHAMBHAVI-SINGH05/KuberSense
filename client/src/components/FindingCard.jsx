import { useState } from 'react';
import SeverityBadge from './SeverityBadge';
import { CodeBlock, ErrorBox } from './ui';
import { explainFinding } from '../api/scans';
import { getErrorMessage } from '../utils/apiError';

export default function FindingCard({ scanId, finding, onShowLine }) {
  const [open, setOpen] = useState(false);
  const [explanation, setExplanation] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function onExplain() {
    setBusy(true);
    setError('');
    try {
      setExplanation(await explainFinding(scanId, finding.id));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="card">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
        className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-4 py-3 text-left hover:bg-raised">
        <SeverityBadge severity={finding.severity} />
        <span className="text-sm font-medium">{finding.title}</span>
        {finding.autoFixAvailable && <span className="rounded-md bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">Can be fixed</span>}
        <span className="ml-auto text-xs text-muted">
          {finding.resourceKind}/{finding.resourceName}
          {finding.container ? `, ${finding.container}` : ''}
          {finding.line ? `, line ${finding.line}` : ''}
        </span>
      </button>

      {/* Closed cards are still printed in full when the report is exported to PDF. */}
      <div className={`${open ? 'block' : 'hidden print:block'} space-y-2 border-t border-line px-4 py-4 text-sm leading-relaxed`}>
        <p>{finding.description}</p>
        <p><span className="font-medium">Why it matters: </span>{finding.impact}</p>
        <p><span className="font-medium">How to fix: </span>{finding.recommendation}</p>
        <p className="text-xs text-muted">
          {finding.ruleId}, <code className="break-all">{finding.yamlPath}</code>
        </p>

        <div className="no-print flex flex-wrap gap-2 pt-1">
          <button type="button" onClick={onExplain} disabled={busy} className="btn">
            {busy ? 'Asking AI…' : explanation ? 'Explain again' : 'Explain with AI'}
          </button>
          {finding.line && <button type="button" onClick={() => onShowLine(finding.line)} className="btn">Show in YAML</button>}
        </div>
        {error && <ErrorBox message={error} />}

        {explanation && (
          <div className="space-y-2 rounded-lg bg-accent-soft p-4">
            <p className="text-xs text-muted">Written by AI. Review it before applying anything.</p>
            <p>{explanation.explanation}</p>
            {explanation.whyItMatters && <p><span className="font-medium">Why it matters: </span>{explanation.whyItMatters}</p>}
            {explanation.howToFix && <p className="whitespace-pre-wrap"><span className="font-medium">How to fix: </span>{explanation.howToFix}</p>}
            {explanation.exampleYaml && <CodeBlock>{explanation.exampleYaml}</CodeBlock>}
            {explanation.caveats && <p className="text-muted">{explanation.caveats}</p>}
          </div>
        )}
      </div>
    </li>
  );
}
