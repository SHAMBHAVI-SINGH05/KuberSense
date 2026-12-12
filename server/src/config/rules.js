// Thresholds used by the rules engine. Kept here (not inside each rule)
// so a team can tune them without touching rule code.
module.exports = {
  minReplicas: 2,             // REL-001: fewer than this = single point of failure
  maxCpuRequestCores: 4,      // COST-002: one container asking for more is flagged
  maxMemoryRequestGiB: 8,     // COST-003
  maxTotalCpuCores: 16,       // COST-004: whole workload (all replicas)
  maxTotalMemoryGiB: 32,      // COST-004
};
