import { Link } from 'react-router-dom';
import { formatMoney, formatUnitPrice } from '../utils/format';
import { Section } from './ui';

export default function CostPanel({ cost, scanId }) {
  return (
    <Section title="Estimated monthly cost"
      action={<Link to={`/cost-planner?scan=${scanId}`} className="link no-print text-sm">Try other sizes</Link>}>
      <p className="text-3xl font-semibold">{formatMoney(cost.monthlyCost, cost.currency)}</p>
      <p className="text-sm text-muted">
        {cost.totalCpuCores} CPU cores and {cost.totalMemoryGiB} GiB memory reserved
      </p>

      {cost.incomplete && (
        <p className="mt-3 rounded-lg bg-warn-soft px-3 py-2 text-sm">
          Incomplete: {cost.missingRequests.length} container(s) have no valid requests and count as 0. The real cost is higher.
        </p>
      )}

      {cost.breakdown?.length > 0 && (
        <div className="mt-3 overflow-x-auto">
          <table className="table tabular-nums">
            <thead><tr><th className="!pl-0">Workload</th><th>Replicas</th><th>CPU</th><th>Memory</th><th className="!pr-0 !text-right">Monthly</th></tr></thead>
            <tbody>
              {cost.breakdown.map((b, i) => (
                <tr key={i}>
                  <td className="!pl-0">{b.name}</td>
                  <td>{b.replicas}</td>
                  <td>{b.cpuCores}</td>
                  <td>{b.memoryGiB} GiB</td>
                  <td className="!pr-0 text-right">{formatMoney(b.monthlyCost, cost.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-3 text-xs text-muted">
        Illustrative estimate at {formatUnitPrice(cost.assumptions.cpuPerCoreHour, cost.currency)} per core-hour and{' '}
        {formatUnitPrice(cost.assumptions.memoryPerGiBHour, cost.currency)} per GiB-hour, {cost.assumptions.hoursPerMonth} hours a month.
        Real bills also depend on node types, discounts, storage and network.
      </p>
    </Section>
  );
}
