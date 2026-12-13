// Default deploy gate (see services/gateService.js). Each user can change it on the Policies page.
module.exports = {
  minScore: 70,          // overall score needed to pass
  blockCritical: true,   // any Critical finding fails the gate
  blockHigh: false,      // any High finding fails the gate
  maxMonthlyCost: null,  // monthly budget in USD; null = no budget check
};
