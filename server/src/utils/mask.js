const { isScalar } = require('yaml');
const { findPlainTextSecrets, MASK } = require('./secrets');

// Returns a copy of the original YAML text with possible secret values replaced
// by ********. This masked text is what gets saved and what the AI may see —
// the real values are never stored.
//
// It edits the text by character position (not by re-printing the YAML), so the
// user's formatting, comments and line numbers stay exactly the same.
function maskSecrets(source, resources) {
  const ranges = [];
  for (const resource of resources) {
    for (const secret of findPlainTextSecrets(resource)) {
      const node = resource.doc.getIn(secret.path, true); // true = return the node, not its value
      if (isScalar(node) && node.range) ranges.push([node.range[0], node.range[1]]);
    }
  }

  // Replace from the end of the text backwards, so earlier positions stay valid.
  ranges.sort((a, b) => b[0] - a[0]);
  let masked = source;
  for (const [start, end] of ranges) {
    masked = masked.slice(0, start) + `"${MASK}"` + masked.slice(end);
  }
  return { masked, maskedCount: ranges.length };
}

module.exports = { maskSecrets };
