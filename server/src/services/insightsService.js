const Scan = require('../models/Scan');
const { calculateScores, countBySeverity } = require('./scoringService');

const TREND_LENGTH = 20;

// Numbers for the Dashboard. MongoDB does the maths ("aggregation"), so we never
// load every scan into memory. $facet runs several calculations in one query.
async function getDashboard(userId) {
  const [result] = await Scan.aggregate([
    { $match: { user: userId } }, // ownership first: only this user's scans
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              scans: { $sum: 1 },
              overall: { $avg: '$scores.overall' },
              security: { $avg: '$scores.security' },
              reliability: { $avg: '$scores.reliability' },
              cost: { $avg: '$scores.cost' },
              Critical: { $sum: '$severityCounts.Critical' },
              High: { $sum: '$severityCounts.High' },
              Medium: { $sum: '$severityCounts.Medium' },
              Low: { $sum: '$severityCounts.Low' },
              gatePassed: { $sum: { $cond: ['$gate.passed', 1, 0] } },
              gateChecked: { $sum: { $cond: [{ $eq: [{ $type: '$gate.passed' }, 'bool'] }, 1, 0] } },
            },
          },
        ],
        recent: [
          { $sort: { createdAt: -1 } },
          { $limit: TREND_LENGTH },
          { $project: { title: 1, createdAt: 1, scores: 1, severityCounts: 1, gate: 1, 'cost.monthlyCost': 1 } },
        ],
        topRules: [
          { $unwind: '$findings' }, // one row per finding
          {
            $group: {
              _id: '$findings.ruleId',
              count: { $sum: 1 },
              title: { $first: '$findings.title' },
              category: { $first: '$findings.category' },
            },
          },
          { $sort: { count: -1, _id: 1 } },
          { $limit: 6 },
        ],
      },
    },
  ]);

  const t = result.totals[0];
  if (!t) return { totalScans: 0 };

  const recent = result.recent.map(({ _id, ...s }) => ({ id: _id.toString(), ...s }));
  return {
    totalScans: t.scans,
    averages: {
      overall: Math.round(t.overall),
      security: Math.round(t.security),
      reliability: Math.round(t.reliability),
      cost: Math.round(t.cost),
    },
    severityTotals: { Critical: t.Critical, High: t.High, Medium: t.Medium, Low: t.Low },
    gate: { passed: t.gatePassed, checked: t.gateChecked },
    trend: [...recent].reverse().map((s) => ({ id: s.id, title: s.title, date: s.createdAt, score: s.scores.overall })),
    recent: recent.slice(0, 5),
    topRules: result.topRules.map(({ _id, ...r }) => ({ ruleId: _id, ...r })),
  };
}

const WORKLOAD_KINDS = ['Deployment', 'StatefulSet', 'Pod'];
const MAX_SCANS = 200;

// One row per workload (e.g. Deployment/web-app) showing its state in the LATEST
// scan that contains it, plus its score in earlier scans.
async function getWorkloads(userId) {
  const scans = await Scan.find({ user: userId })
    .select('title createdAt resources findings cost.breakdown')
    .sort({ createdAt: -1 })
    .limit(MAX_SCANS)
    .lean();

  const workloads = new Map();
  for (const scan of scans) {
    const seen = new Set(); // the same name twice in one file counts once
    for (const r of scan.resources) {
      const key = `${r.kind}|${r.namespace}|${r.name}`;
      if (!WORKLOAD_KINDS.includes(r.kind) || seen.has(key)) continue;
      seen.add(key);

      const findings = scan.findings.filter(
        (f) => f.resourceKind === r.kind && f.resourceName === r.name && f.namespace === r.namespace,
      );
      const scores = calculateScores(findings);
      const known = workloads.get(key);
      if (known) {
        if (known.history.length < 10) known.history.unshift({ scanId: scan._id, date: scan.createdAt, score: scores.overall });
        known.scanCount += 1;
        continue;
      }

      const usage = scan.cost?.breakdown?.find(
        (b) => b.kind === r.kind && b.name === r.name && (b.namespace === undefined || b.namespace === r.namespace),
      );
      workloads.set(key, {
        key, kind: r.kind, name: r.name, namespace: r.namespace,
        scanId: scan._id, scanTitle: scan.title, lastScanned: scan.createdAt, scanCount: 1,
        scores, severityCounts: countBySeverity(findings),
        replicas: usage?.replicas ?? null, monthlyCost: usage?.monthlyCost ?? null,
        history: [{ scanId: scan._id, date: scan.createdAt, score: scores.overall }],
      });
    }
  }
  // Worst first: that is where attention is needed.
  return [...workloads.values()].sort((a, b) => a.scores.overall - b.scores.overall);
}

module.exports = { getDashboard, getWorkloads };
