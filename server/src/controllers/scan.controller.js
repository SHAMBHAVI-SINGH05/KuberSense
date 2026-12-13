const Scan = require('../models/Scan');
const { analyzeYaml } = require('../services/scanService');
const { getSettings } = require('../services/settingsService');

// Makes user text safe to use inside a regular expression ("a.b" must not match "axb").
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// POST /api/scans  — analyze YAML and save the result
async function createScan(req, res) {
  const { yaml, title, source, fileName } = req.body;
  const result = analyzeYaml(yaml, getSettings(req.user)); // throws 422 for empty/malformed/unsupported input

  const scan = await Scan.create({
    user: req.user._id,
    title: title || fileName || `Scan ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`,
    source,
    fileName,
    ...result,
  });
  res.status(201).json({ scan });
}

// GET /api/scans?search=&severity=&minScore=&maxScore=&page=&limit=
async function listScans(req, res) {
  const { search, severity, minScore, maxScore, page, limit } = req.validated.query;

  const filter = { user: req.user._id }; // ownership: only my scans
  if (search) filter.title = { $regex: escapeRegex(search), $options: 'i' };
  if (severity) filter[`severityCounts.${severity}`] = { $gt: 0 };
  if (minScore !== undefined || maxScore !== undefined) {
    filter['scores.overall'] = {};
    if (minScore !== undefined) filter['scores.overall'].$gte = minScore;
    if (maxScore !== undefined) filter['scores.overall'].$lte = maxScore;
  }

  const [scans, total] = await Promise.all([
    Scan.find(filter)
      .select('title source fileName scores severityCounts cost.monthlyCost cost.currency gate.passed resources createdAt')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Scan.countDocuments(filter),
  ]);

  res.json({ scans, page, limit, total, totalPages: Math.ceil(total / limit) });
}

// GET /api/scans/:id  (loadScan already checked ownership)
function getScan(req, res) {
  res.json({ scan: req.scan });
}

// DELETE /api/scans/:id
async function deleteScan(req, res) {
  await req.scan.deleteOne();
  res.status(204).end();
}

module.exports = { createScan, listScans, getScan, deleteScan };
