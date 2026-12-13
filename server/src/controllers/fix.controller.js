const Scan = require('../models/Scan');
const AppError = require('../utils/AppError');
const { getSettings } = require('../services/settingsService');
const { listFixes, previewFixes } = require('../services/fixService');
const { compareScans } = require('../services/compareService');

// GET /api/scans/:id/fixes — what can be fixed automatically, and what can't (and why)
function getFixes(req, res) {
  res.json(listFixes(req.scan, getSettings(req.user)));
}

// POST /api/scans/:id/fixes/preview — applies the chosen fixes to a copy; saves nothing
function preview(req, res) {
  res.json(previewFixes(req.scan, req.body.findingIds, getSettings(req.user)));
}

// GET /api/scans/compare?base=&target=
async function compare(req, res) {
  const { base, target } = req.validated.query;
  const scans = await Scan.find({ _id: { $in: [base, target] }, user: req.user._id }); // only my scans
  const byId = (id) => scans.find((s) => s.id === id);
  if (!byId(base) || !byId(target)) throw new AppError(404, 'Scan not found');
  res.json(compareScans(byId(base), byId(target)));
}

module.exports = { getFixes, preview, compare };
