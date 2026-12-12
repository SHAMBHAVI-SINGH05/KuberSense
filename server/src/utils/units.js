// Kubernetes writes resource sizes as strings like "500m" or "512Mi".
// These helpers turn them into plain numbers (CPU cores, GiB of memory).
// Invalid values return null so callers can report them instead of crashing.

// CPU: "2" = 2 cores, "0.5" = half a core, "500m" = 500 millicores = 0.5 cores.
function parseCpu(value) {
  if (typeof value === 'number') return value >= 0 ? value : null;
  if (typeof value !== 'string') return null;
  const s = value.trim();
  let m = s.match(/^(\d+(?:\.\d+)?)m$/);
  if (m) return Number(m[1]) / 1000;
  m = s.match(/^(\d+(?:\.\d+)?)$/);
  if (m) return Number(m[1]);
  return null;
}

const GiB = 1024 ** 3;
// Binary suffixes (powers of 1024) and decimal suffixes (powers of 1000).
const MEMORY_UNITS = {
  Ki: 1024, Mi: 1024 ** 2, Gi: 1024 ** 3, Ti: 1024 ** 4, Pi: 1024 ** 5, Ei: 1024 ** 6,
  k: 1e3, K: 1e3, M: 1e6, G: 1e9, T: 1e12, P: 1e15, E: 1e18,
  '': 1, // plain number = bytes
};

// Memory: returns GiB. "512Mi" = 0.5, "1Gi" = 1, "1G" ≈ 0.93, "1048576" (bytes) ≈ 0.001.
function parseMemory(value) {
  if (typeof value === 'number') return value >= 0 ? value / GiB : null;
  if (typeof value !== 'string') return null;
  const m = value.trim().match(/^(\d+(?:\.\d+)?)(Ki|Mi|Gi|Ti|Pi|Ei|k|K|M|G|T|P|E)?$/);
  if (!m) return null;
  return (Number(m[1]) * MEMORY_UNITS[m[2] || '']) / GiB;
}

function round(n, digits = 2) {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

module.exports = { parseCpu, parseMemory, round };
