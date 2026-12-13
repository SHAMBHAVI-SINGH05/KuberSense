const { visit, isScalar, isMap, isSeq, isAlias } = require('yaml');
const { MASK, looksLikeSecretName, isLiteralSecretValue, isSecretFlag, findInlineSecrets } = require('./secrets');

// Finds "password = value" / "password: value" lines inside a multi-line text,
// e.g. an application.properties file stored in a ConfigMap.
function findAssignments(text) {
  const found = [];
  const line = /^([ \t]*(?:export[ \t]+)?["']?([\w.-]+)["']?[ \t]*[:=][ \t]*)(\S.*?)[ \t\r]*$/gm;
  for (const m of text.matchAll(line)) {
    if (!looksLikeSecretName(m[2]) || !isLiteralSecretValue(m[3])) continue;
    const start = m.index + m[1].length;
    found.push({ start, end: start + m[3].length });
  }
  return found;
}

// Returns a copy of the original YAML text with possible secret values replaced
// by ********. This masked text is what gets saved and what the AI may see —
// the real values are never stored.
//
// It walks EVERY value in EVERY document (also kinds we don't scan), and edits the
// text by character position (not by re-printing the YAML), so the user's
// formatting, comments and line numbers stay exactly the same.
function maskSecrets(source, documents) {
  const ranges = [];           // [start, end, replacement]
  const hiddenNodes = new Set();

  // Hide a whole value. An alias (*pw) is followed to the place where the value is written.
  function hide(node, doc) {
    if (isAlias(node)) return hide(node.resolve(doc), doc);
    if (isMap(node)) return node.items.forEach((pair) => hide(pair.value, doc));
    if (isSeq(node)) return node.items.forEach((item) => hide(item, doc));
    if (!isScalar(node) || !node.range || hiddenNodes.has(node) || !isLiteralSecretValue(node.value)) return undefined;

    hiddenNodes.add(node);
    const [start, end] = node.range;
    // Keep the same number of line breaks, so line numbers below don't shift and
    // a multi-line value (value: |) doesn't swallow the line after it.
    const lineBreaks = source.slice(start, end).match(/\r?\n/g) || [];
    ranges.push([start, end, `"${MASK}"${lineBreaks.join('')}`]);
    return undefined;
  }

  const valueOf = (node, doc) => {
    const target = isAlias(node) ? node.resolve(doc) : node;
    return isScalar(target) ? target.value : undefined;
  };

  // Pass 1: values that are secrets as a whole.
  for (const { doc } of documents) {
    visit(doc, {
      Map(_, node) {
        // { name: DB_PASSWORD, value: ... } — environment variables, HTTP headers...
        if (looksLikeSecretName(valueOf(node.get('name', true), doc))) hide(node.get('value', true), doc);

        const kind = valueOf(node.get('kind', true), doc);
        const isRootWithoutKind = node === doc.contents && !kind; // could be a Secret: be careful
        if (kind === 'Secret' || isRootWithoutKind) {
          hide(node.get('data', true), doc);
          hide(node.get('stringData', true), doc);
        }
        if (kind === 'ConfigMap') {
          const data = node.get('data', true);
          if (isMap(data)) {
            for (const pair of data.items) {
              if (looksLikeSecretName(valueOf(pair.key, doc))) hide(pair.value, doc);
            }
          }
        }
      },
      Seq(_, node) {
        // ["--password", "abc"]: the value is the item after the option
        node.items.forEach((item, i) => {
          const next = node.items[i + 1];
          if (isSecretFlag(valueOf(item, doc)) && next && !String(valueOf(next, doc)).startsWith('-')) hide(next, doc);
        });
      },
    });
  }

  // Pass 2: secrets that are only PART of a value, e.g. the password in a URL.
  for (const { doc } of documents) {
    visit(doc, {
      Scalar(_, node) {
        if (!node.range || hiddenNodes.has(node)) return;
        const [start, end] = node.range;
        const text = source.slice(start, end);
        const isMultiLine = node.type === 'BLOCK_LITERAL' || node.type === 'BLOCK_FOLDED';
        const parts = [...findInlineSecrets(text), ...(isMultiLine ? findAssignments(text) : [])];
        for (const p of parts) ranges.push([start + p.start, start + p.end, MASK]);
      },
    });
  }

  // Join ranges that overlap, so nothing is replaced twice.
  ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const merged = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (last && range[0] < last[1]) last[1] = Math.max(last[1], range[1]);
    else merged.push([...range]);
  }

  // Replace from the end of the text backwards, so earlier positions stay valid.
  let masked = source;
  for (const [start, end, replacement] of merged.reverse()) {
    masked = masked.slice(0, start) + replacement + masked.slice(end);
  }
  return { masked, maskedCount: merged.length };
}

// For free text such as a question typed to the AI.
function maskText(text) {
  const parts = [...findInlineSecrets(text), ...findAssignments(text)].sort((a, b) => b.start - a.start);
  return parts.reduce((out, p) => out.slice(0, p.start) + MASK + out.slice(p.end), text);
}

module.exports = { maskSecrets, maskText };
