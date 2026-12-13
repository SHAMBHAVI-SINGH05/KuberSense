export const SEVERITIES = ['Critical', 'High', 'Medium', 'Low'];
export const CATEGORIES = ['Security', 'Reliability', 'Cost'];

// Dot/bar colour per severity. The word is always shown too, so colour is never the only clue.
export const SEVERITY_COLOR = {
  Critical: 'var(--critical)',
  High: 'var(--serious)',
  Medium: 'var(--warning)',
  Low: 'var(--series-1)',
};

// Same limits as the server's grades (config/scoring.js).
export function scoreLevel(score) {
  if (score >= 90) return { label: 'Excellent', color: 'var(--good)' };
  if (score >= 75) return { label: 'Good', color: 'var(--good)' };
  if (score >= 50) return { label: 'Fair', color: 'var(--warning)' };
  return { label: 'Poor', color: 'var(--critical)' };
}

export function formatDate(value) {
  return new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function formatMoney(amount, currency = 'USD') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount ?? 0);
}

// Hourly prices are tiny ($0.0042), so two decimals would show $0.00.
export function formatUnitPrice(amount, currency = 'USD') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 6 }).format(amount ?? 0);
}

// +5, −3 or 0
export function formatDelta(n) {
  if (n === 0) return '0';
  return n > 0 ? `+${n}` : `−${Math.abs(n)}`;
}

export function downloadText(fileName, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/yaml' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}
