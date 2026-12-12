const { SUPPORTED_KINDS, isObject } = require('../utils/k8s');

// Checks each parsed document looks like a Kubernetes object and sorts it into
// supported resources (we scan them) and unsupported ones (we report them).
//
// Returns { resources, unsupported, issues }
//   resources:   supported, scannable objects (with data, doc, lineOf)
//   unsupported: [{ docIndex, kind, name, line }] — reported, not scanned
//   issues:      documents that are not Kubernetes objects at all
function classifyDocuments(documents) {
  const resources = [];
  const unsupported = [];
  const issues = [];

  for (const d of documents) {
    if (!isObject(d.data)) {
      issues.push({ docIndex: d.index, line: d.startLine, message: 'Document is not a Kubernetes object (expected key: value pairs).' });
      continue;
    }
    const { kind, apiVersion, metadata } = d.data;
    if (typeof kind !== 'string' || !kind) {
      issues.push({ docIndex: d.index, line: d.startLine, message: 'Missing "kind" (e.g. Deployment, Service).' });
      continue;
    }
    if (typeof apiVersion !== 'string' || !apiVersion) {
      issues.push({ docIndex: d.index, line: d.startLine, message: `${kind}: missing "apiVersion".` });
    }

    const name = (isObject(metadata) && typeof metadata.name === 'string' && metadata.name) || '(unnamed)';
    const namespace = (isObject(metadata) && metadata.namespace) || 'default';

    const base = { docIndex: d.index, kind, name, namespace, line: d.startLine };
    if (SUPPORTED_KINDS.includes(kind)) {
      if (name === '(unnamed)') issues.push({ docIndex: d.index, line: d.startLine, message: `${kind}: missing metadata.name.` });
      resources.push({ ...base, data: d.data, doc: d.doc, lineOf: d.lineOf, text: d.text });
    } else {
      // Kept (with data) only so secrets inside e.g. a Secret can still be masked.
      unsupported.push({ ...base, data: d.data, doc: d.doc });
    }
  }

  return { resources, unsupported, issues };
}

module.exports = { classifyDocuments, SUPPORTED_KINDS };
