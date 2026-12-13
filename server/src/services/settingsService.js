const defaultRules = require('../config/rules');
const defaultPricing = require('../config/pricing');
const defaultGate = require('../config/gate');

const THRESHOLD_KEYS = Object.keys(defaultRules);

// Mongoose sub-documents → plain objects, without empty fields.
function plain(value) {
  const obj = value?.toObject ? value.toObject() : value || {};
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
}

// What a scan should use for this user: the defaults from config/, with the
// user's own choices on top. New users simply get the defaults.
function getSettings(user) {
  const saved = plain(user?.settings);
  return {
    thresholds: { ...defaultRules, ...plain(saved.thresholds) },
    disabledRules: [...(saved.disabledRules || [])],
    gate: { ...defaultGate, ...plain(saved.gate) },
    pricing: { ...defaultPricing, ...plain(saved.pricing) },
  };
}

const defaults = { thresholds: defaultRules, disabledRules: [], gate: defaultGate, pricing: defaultPricing };

module.exports = { getSettings, defaults, THRESHOLD_KEYS };
