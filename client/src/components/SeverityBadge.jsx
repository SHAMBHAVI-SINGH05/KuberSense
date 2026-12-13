import { SEVERITY_COLOR } from '../utils/format';

// Coloured dot + word (+ optional count). The word means colour is never the only clue.
export default function SeverityBadge({ severity, count }) {
  return (
    <span className="inline-flex h-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-line px-2 py-0.5 text-xs font-medium">
      <span className="h-2 w-2 rounded-full" style={{ background: SEVERITY_COLOR[severity] }} />
      {severity}{count !== undefined && <span className="text-muted">{count}</span>}
    </span>
  );
}
