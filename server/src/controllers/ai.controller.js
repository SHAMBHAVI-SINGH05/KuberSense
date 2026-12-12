const AppError = require('../utils/AppError');
const aiService = require('../services/aiService');
const { parseYaml } = require('../services/yamlParser');

// POST /api/scans/:id/ai/summary
// Generates a summary from the saved findings and stores it on the scan.
async function summarize(req, res) {
  const scan = req.scan;
  if (scan.findings.length === 0) {
    throw new AppError(422, 'This scan has no findings to summarise.');
  }
  const summary = await aiService.summarizeScan(scan);
  scan.ai = { ...scan.ai, summary };
  await scan.save();
  res.json({ summary });
}

// POST /api/scans/:id/findings/:findingId/explain
// Explains one finding using its (already masked) resource YAML. Not stored.
async function explain(req, res) {
  const finding = req.scan.findings.id(req.params.findingId); // Mongoose helper for embedded docs
  if (!finding) throw new AppError(404, 'Finding not found');

  // Only the one resource the finding belongs to is sent, not the whole file.
  let snippet = null;
  try {
    snippet = parseYaml(req.scan.yaml).documents[finding.docIndex]?.text ?? null;
  } catch {
    snippet = null;
  }

  const explanation = await aiService.explainFinding(finding, snippet);
  res.json({ explanation });
}

module.exports = { summarize, explain };
