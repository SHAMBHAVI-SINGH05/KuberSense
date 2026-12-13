import { Link } from 'react-router-dom';
import { SEVERITIES, formatMoney } from '../utils/format';
import Icon from './Icon';
import { ScoreMeter, ScoreRing } from './ui';
import SeverityBadge from './SeverityBadge';

// Top of the report: overall score, category scores, issue counts and the deploy gate.
export default function ScoreCards({ scan }) {
  const { scores, severityCounts, gate, cost } = scan;
  const hasGate = typeof gate?.passed === 'boolean';

  return (
    <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
      <section className="card flex flex-wrap items-center gap-6 p-5">
        <ScoreRing score={scores.overall} />
        <div className="min-w-52 flex-1 space-y-3">
          <ScoreMeter label="Security" score={scores.security} />
          <ScoreMeter label="Reliability" score={scores.reliability} />
          <ScoreMeter label="Cost efficiency" score={scores.cost} />
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 border-t border-line pt-4">
          {SEVERITIES.map((s) => <SeverityBadge key={s} severity={s} count={severityCounts[s] ?? 0} />)}
          <span className="ml-auto text-sm text-muted">Estimated {formatMoney(cost.monthlyCost, cost.currency)} / month</span>
        </div>
      </section>

      <section className="card p-5">
        {hasGate ? (
          <>
            <p className={`flex items-center gap-2 text-lg font-semibold ${gate.passed ? 'text-good-ink' : 'text-bad-ink'}`}>
              <Icon name={gate.passed ? 'check' : 'cross'} />
              {gate.passed ? 'Passes your deploy gate' : 'Fails your deploy gate'}
            </p>
            <ul className="mt-3 space-y-2.5 text-sm">
              {gate.checks.map((c) => (
                <li key={c.name} className="flex gap-2">
                  <span className={c.passed ? 'text-good-ink' : 'text-bad-ink'}>
                    <Icon name={c.passed ? 'check' : 'cross'} className="mt-0.5 h-4 w-4" />
                  </span>
                  <span>{c.name}<span className="block text-muted">{c.detail}</span></span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-sm text-muted">This scan was saved before deploy gates existed. Scan the file again to check it.</p>
        )}
        <Link to="/policies" className="link no-print mt-4 inline-block text-sm">Change gate rules</Link>
      </section>
    </div>
  );
}
