import { Fragment, useMemo, useState } from 'react';
import { diffLines } from 'diff';

const CONTEXT = 3; // unchanged lines shown around each change

// Turns two texts into side-by-side rows: { left, right } with line numbers.
function buildRows(before, after) {
  const rows = [];
  let l = 1;
  let r = 1;
  const lines = (text) => text.replace(/\n$/, '').split('\n');
  const parts = diffLines(before, after);

  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    if (!part.added && !part.removed) {
      for (const text of lines(part.value)) rows.push({ left: { n: l++, text }, right: { n: r++, text }, changed: false });
      continue;
    }
    // A removed block followed by an added block is an edit: show them next to each other.
    const removed = part.removed ? lines(part.value) : [];
    const next = parts[i + 1];
    const added = part.added ? lines(part.value) : next?.added ? lines(next.value) : [];
    if (part.removed && next?.added) i += 1;
    for (let k = 0; k < Math.max(removed.length, added.length); k += 1) {
      rows.push({
        left: k < removed.length ? { n: l++, text: removed[k] } : null,
        right: k < added.length ? { n: r++, text: added[k] } : null,
        changed: true,
      });
    }
  }
  return rows;
}

function Cell({ side, kind }) {
  const tone = !side ? 'bg-raised' : kind === 'removed' ? 'bg-bad-soft' : kind === 'added' ? 'bg-good-soft' : '';
  const sign = side && kind === 'removed' ? '−' : side && kind === 'added' ? '+' : ' ';
  return (
    <>
      <td className={`w-10 select-none px-2 text-right text-muted ${tone}`}>{side?.n}</td>
      <td className={`whitespace-pre pr-4 ${tone}`}>{side ? `${sign} ${side.text}` : ''}</td>
    </>
  );
}

export default function DiffView({ before, after }) {
  const [showAll, setShowAll] = useState(false);
  const rows = useMemo(() => buildRows(before, after), [before, after]);

  // Keep only rows close to a change, unless the user wants the whole file.
  const visible = useMemo(() => {
    if (showAll) return rows.map((_, i) => i);
    const keep = new Set();
    rows.forEach((row, i) => {
      if (!row.changed) return;
      for (let k = Math.max(0, i - CONTEXT); k <= Math.min(rows.length - 1, i + CONTEXT); k += 1) keep.add(k);
    });
    return [...keep].sort((a, b) => a - b);
  }, [rows, showAll]);

  return (
    <div>
      <div className="mb-2 flex items-center text-sm">
        <span className="text-muted">Before on the left, after on the right</span>
        <button type="button" onClick={() => setShowAll(!showAll)} className="link ml-auto">
          {showAll ? 'Show changes only' : 'Show whole file'}
        </button>
      </div>
      <div className="max-h-[32rem] overflow-auto rounded-lg border border-line">
        <table className="w-full font-mono text-xs leading-6">
          <tbody>
            {visible.map((i, k) => (
              <Fragment key={i}>
                {k > 0 && visible[k - 1] !== i - 1 && (
                  <tr><td colSpan={4} className="bg-raised px-3 text-muted">{i - visible[k - 1] - 1} unchanged lines</td></tr>
                )}
                <tr>
                  <Cell side={rows[i].left} kind={rows[i].changed ? 'removed' : ''} />
                  <Cell side={rows[i].right} kind={rows[i].changed ? 'added' : ''} />
                </tr>
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
