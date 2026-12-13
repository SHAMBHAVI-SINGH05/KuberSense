const { z } = require('zod');
const { rules } = require('../rules');

const limit = (max) => z.number().positive().max(max);

// Policies page: rule limits, switched-off rules and the deploy gate.
const policySchema = z.object({
  thresholds: z.object({
    minReplicas: z.number().int().min(1).max(20),
    maxCpuRequestCores: limit(256),
    maxMemoryRequestGiB: limit(4096),
    maxTotalCpuCores: limit(10000),
    maxTotalMemoryGiB: limit(100000),
  }),
  disabledRules: z.array(z.enum(rules.map((r) => r.id))).max(rules.length),
  gate: z.object({
    minScore: z.number().int().min(0).max(100),
    blockCritical: z.boolean(),
    blockHigh: z.boolean(),
    maxMonthlyCost: z.number().min(0).max(10_000_000).nullable(),
  }),
});

// Settings page: prices used for the cost estimate.
const pricingSchema = z.object({
  cpuPerCoreHour: z.number().min(0).max(100),
  memoryPerGiBHour: z.number().min(0).max(100),
});

module.exports = { policySchema, pricingSchema };
