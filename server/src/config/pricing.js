// EXAMPLE prices used for the cost ESTIMATE. They are rough, illustrative
// on-demand rates — not a quote from any cloud provider. Adjust for your setup.
module.exports = {
  currency: 'USD',
  cpuPerCoreHour: 0.0316,   // price of 1 vCPU for 1 hour
  memoryPerGiBHour: 0.0042, // price of 1 GiB of RAM for 1 hour
  hoursPerMonth: 730,       // 24 × 365 / 12
};
