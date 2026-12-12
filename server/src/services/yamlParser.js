const { parseAllDocuments, LineCounter, isMap, isSeq, isScalar } = require('yaml');
const AppError = require('../utils/AppError');

const MAX_DOCUMENTS = 50;
// YAML "aliases" (*name) can be nested to expand into gigabytes of data
// ("billion laughs" attack). Above this count we refuse to expand.
const MAX_ALIAS_COUNT = 100;

function firstLine(message) {
  return String(message).split('\n')[0];
}

// Turns raw text into parsed documents. The YAML is only READ as data,
// never executed or sent to a cluster.
//
// Returns { documents: [{ index, data, startLine, text, lineOf(path) }], lineCounter }
// Throws AppError 422 with line/column details for empty or malformed input.
function parseYaml(source) {
  if (typeof source !== 'string' || source.trim() === '') {
    throw new AppError(422, 'YAML input is empty', [
      { message: 'Paste or upload at least one Kubernetes resource.' },
    ]);
  }

  // LineCounter records where each line starts, so we can turn a character
  // offset (e.g. 351) into a line and column (e.g. line 18, col 5).
  const lineCounter = new LineCounter();
  const yamlDocs = Array.from(parseAllDocuments(source, { lineCounter, prettyErrors: true }));

  // 1. Syntax errors (bad indentation, unclosed quotes, duplicate keys...)
  const errors = [];
  yamlDocs.forEach((doc, docIndex) => {
    for (const err of doc.errors) {
      const pos = err.linePos?.[0];
      errors.push({ docIndex, line: pos?.line ?? null, col: pos?.col ?? null, message: firstLine(err.message) });
    }
  });
  if (errors.length > 0) {
    throw new AppError(422, 'YAML could not be parsed', errors);
  }

  // 2. Convert each document to a plain JS object.
  const documents = [];
  for (const doc of yamlDocs) {
    let data;
    try {
      data = doc.toJS({ maxAliasCount: MAX_ALIAS_COUNT });
    } catch (err) {
      throw new AppError(422, 'YAML could not be parsed', [{ message: firstLine(err.message) }]);
    }
    if (data === null || data === undefined) continue; // empty document, e.g. a trailing "---"

    const index = documents.length;
    const startOffset = doc.contents?.range?.[0] ?? doc.range[0];
    documents.push({
      index,
      data,
      doc, // the yaml node tree (needed for line numbers and masking)
      startLine: lineCounter.linePos(startOffset).line,
      text: source.slice(doc.range[0], doc.range[1]),
      lineOf: (path) => lineOf(doc, path, lineCounter),
    });
  }

  if (documents.length === 0) {
    throw new AppError(422, 'YAML input is empty', [
      { message: 'The input only contains comments or empty documents.' },
    ]);
  }
  if (documents.length > MAX_DOCUMENTS) {
    throw new AppError(422, `Too many documents (${documents.length}). The limit is ${MAX_DOCUMENTS}.`);
  }

  return { documents, lineCounter };
}

// Finds the line of a path such as ['spec','template','spec','containers',0,'securityContext'].
// Walks the node tree step by step; if part of the path is missing (e.g. no
// securityContext was written), returns the line of the deepest part that exists,
// which is where the user would add the missing field.
function lineOf(doc, path, lineCounter) {
  let node = doc.contents;
  let line = node?.range ? lineCounter.linePos(node.range[0]).line : 1;

  for (const segment of path) {
    if (isMap(node)) {
      const pair = node.items.find((p) => isScalar(p.key) && p.key.value === segment);
      if (!pair) break;
      line = lineCounter.linePos(pair.key.range[0]).line; // the line where "key:" is written
      node = pair.value;
    } else if (isSeq(node)) {
      const item = node.items[segment];
      if (!item?.range) break;
      line = lineCounter.linePos(item.range[0]).line;
      node = item;
    } else {
      break;
    }
  }
  return line;
}

module.exports = { parseYaml, MAX_DOCUMENTS };
