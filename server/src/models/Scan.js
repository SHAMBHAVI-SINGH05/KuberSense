const mongoose = require('mongoose');

const SEVERITIES = ['Critical', 'High', 'Medium', 'Low'];
const CATEGORIES = ['Reliability', 'Security', 'Cost'];

function cleanJson(doc, ret) {
  ret.id = ret._id.toString();
  delete ret._id;
  delete ret.__v;
  return ret;
}

// One finding, exactly the shape the rules engine produces.
// Each embedded finding gets its own _id so the AI can explain a specific one.
const findingSchema = new mongoose.Schema(
  {
    ruleId: { type: String, required: true },
    category: { type: String, enum: CATEGORIES, required: true },
    severity: { type: String, enum: SEVERITIES, required: true },
    title: { type: String, required: true },
    description: String,
    impact: String,
    recommendation: String,
    resourceKind: String,
    resourceName: String,
    namespace: String,
    container: String,
    yamlPath: String,
    line: Number,
    docIndex: Number,
    source: { type: String, enum: ['built-in', 'policy'], default: 'built-in' },
    autoFixAvailable: { type: Boolean, default: false },
  },
  { toJSON: { transform: cleanJson } }
);

const resourceSchema = new mongoose.Schema(
  { docIndex: Number, kind: String, name: String, namespace: String, line: Number, supported: Boolean },
  { _id: false }
);

const scanSchema = new mongoose.Schema(
  {
    // Owner. Every query filters by this, so users only ever see their own scans.
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    source: { type: String, enum: ['paste', 'upload', 'fix'], default: 'paste' },
    fileName: { type: String, trim: true, maxlength: 255 },

    // The scanned YAML with possible secrets replaced by ******** (never the real values).
    yaml: { type: String, required: true },
    maskedSecretCount: { type: Number, default: 0 },

    resources: [resourceSchema],
    unsupported: [resourceSchema],
    warnings: [{ _id: false, docIndex: Number, line: Number, message: String }],

    findings: [findingSchema],

    scores: {
      overall: { type: Number, min: 0, max: 100, required: true },
      reliability: { type: Number, min: 0, max: 100, required: true },
      security: { type: Number, min: 0, max: 100, required: true },
      cost: { type: Number, min: 0, max: 100, required: true },
      grade: String,
    },
    // Stored separately so history lists and filters don't need to load every finding.
    severityCounts: {
      Critical: { type: Number, default: 0 },
      High: { type: Number, default: 0 },
      Medium: { type: Number, default: 0 },
      Low: { type: Number, default: 0 },
    },
    // Flexible shape (breakdown list, assumptions) — always an estimate.
    cost: { type: mongoose.Schema.Types.Mixed, required: true },

    // Deploy gate result at the time of the scan (later policy changes don't rewrite history).
    gate: {
      passed: Boolean,
      checks: [{ _id: false, name: String, passed: Boolean, detail: String }],
    },
    disabledRules: [String],

    ai: {
      summary: {
        summary: String,
        topRisks: [String],
        nextSteps: [String],
        model: String,
        generatedAt: Date,
      },
    },
  },
  { timestamps: true, toJSON: { transform: cleanJson } }
);

// History page: "my scans, newest first" → this index makes that query fast.
scanSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('Scan', scanSchema);
module.exports.SEVERITIES = SEVERITIES;
