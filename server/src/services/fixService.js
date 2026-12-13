const AppError = require('../utils/AppError');
const { parseYaml } = require('./yamlParser');
const { analyzeYaml } = require('./scanService');
const { planFix, manualReason } = require('./fixCatalog');

// Splits a scan's findings into "KubeSense can fix this" and "you must decide".
function listFixes(scan, settings) {
  const fixable = [];
  const manual = [];
  for (const f of scan.findings) {
    const base = {
      findingId: f.id, ruleId: f.ruleId, severity: f.severity, title: f.title,
      resource: `${f.resourceKind}/${f.resourceName}`, container: f.container, line: f.line,
    };
    const plan = planFix(f, settings.thresholds);
    if (plan) fixable.push({ ...base, level: plan.level, change: plan.change, note: plan.note });
    else manual.push({ ...base, reason: manualReason(f), recommendation: f.recommendation });
  }
  return { fixable, manual };
}

// Prints parsed documents back to YAML text (comments are kept).
function printDocuments(documents, source) {
  // Follow the user's list style: "- item" level with its parent key, or indented.
  const indentSeq = !/^( *)[\w-]+:[ \t]*\r?\n\1- /m.test(source);
  return documents
    .map(({ doc }, i) => {
      if (i > 0) doc.directives.docStart = true; // print the "---" separator
      return doc.toString({ lineWidth: 0, indentSeq });
    })
    .join('');
}

const pickResult = (r) => ({
  scores: r.scores, severityCounts: r.severityCounts, cost: r.cost, gate: r.gate, findingCount: r.findings.length,
});

// Applies the chosen fixes to a COPY of the YAML and scans the result again,
// so the "after" score is measured, not predicted. Saves nothing.
function previewFixes(scan, findingIds, settings) {
  const source = scan.yaml;
  const { documents } = parseYaml(source);
  // Both sides are printed the same way, so the comparison shows only real changes.
  const before = printDocuments(parseYaml(source).documents, source);

  const applied = [];
  let after;
  let afterResult;
  try {
    for (const id of new Set(findingIds)) {
      const finding = scan.findings.find((f) => f.id === id);
      if (!finding) throw new AppError(404, 'Finding not found');
      const plan = planFix(finding, settings.thresholds);
      if (!plan) throw new AppError(422, `${finding.ruleId} has no automatic fix.`);
      plan.apply(documents[finding.docIndex].doc);
      applied.push({ findingId: id, ruleId: finding.ruleId, change: plan.change, note: plan.note });
    }
    after = printDocuments(documents, source);
    afterResult = analyzeYaml(after, settings);
  } catch (err) {
    if (err instanceof AppError && err.message !== 'YAML could not be parsed') throw err;
    // Happens with unusual YAML, e.g. when a value is shared through an alias.
    throw new AppError(422, 'These fixes could not be applied safely to this YAML. Please edit it by hand.');
  }

  return {
    before,
    after,
    applied,
    beforeResult: pickResult(analyzeYaml(source, settings)),
    afterResult: pickResult(afterResult),
    remaining: afterResult.findings,
  };
}

module.exports = { listFixes, previewFixes };
