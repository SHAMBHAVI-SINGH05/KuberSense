import api from './client';

export async function createScan({ yaml, title, source, fileName }) {
  const res = await api.post('/scans', { yaml, title: title || undefined, source, fileName: fileName || undefined });
  return res.data.scan;
}

// params: { search, severity, minScore, maxScore, page, limit } — empty values are dropped
export async function listScans(params = {}) {
  const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null));
  const res = await api.get('/scans', { params: clean });
  return res.data; // { scans, page, limit, total, totalPages }
}

export async function getScan(id) {
  const res = await api.get(`/scans/${id}`);
  return res.data.scan;
}

export async function deleteScan(id) {
  await api.delete(`/scans/${id}`);
}

export async function generateSummary(id) {
  const res = await api.post(`/scans/${id}/ai/summary`);
  return res.data.summary;
}

export async function explainFinding(scanId, findingId) {
  const res = await api.post(`/scans/${scanId}/findings/${findingId}/explain`);
  return res.data.explanation;
}
