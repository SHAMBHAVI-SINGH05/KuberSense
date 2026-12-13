const { getDashboard, getWorkloads } = require('../services/insightsService');
const { getSettings, defaults } = require('../services/settingsService');
const { rules } = require('../rules');
const examples = require('../rules/examples');

// GET /api/dashboard
async function dashboard(req, res) {
  res.json(await getDashboard(req.user._id));
}

// GET /api/workloads
async function workloads(req, res) {
  res.json({ workloads: await getWorkloads(req.user._id) });
}

// GET /api/rules — the same rule files the scanner runs, so this list is never out of date.
function listRules(req, res) {
  const { disabledRules } = getSettings(req.user);
  res.json({
    rules: rules.map(({ id, category, severity, title, appliesTo, impact, recommendation }) => ({
      id, category, severity, title, appliesTo, impact, recommendation,
      enabled: !disabledRules.includes(id),
      example: { bad: examples[id].bad, good: examples[id].good },
    })),
  });
}

// GET /api/settings
function getUserSettings(req, res) {
  res.json({ settings: getSettings(req.user), defaults });
}

// PUT /api/settings/policy
async function updatePolicy(req, res) {
  const { thresholds, disabledRules, gate } = req.body;
  req.user.set({
    'settings.thresholds': thresholds,
    'settings.disabledRules': [...new Set(disabledRules)],
    'settings.gate': gate,
  });
  await req.user.save();
  res.json({ settings: getSettings(req.user) });
}

// PUT /api/settings/pricing
async function updatePricing(req, res) {
  req.user.set('settings.pricing', req.body);
  await req.user.save();
  res.json({ settings: getSettings(req.user) });
}

module.exports = { dashboard, workloads, listRules, getUserSettings, updatePolicy, updatePricing };
