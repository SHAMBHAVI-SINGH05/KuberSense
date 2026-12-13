import api from './client';

const data = (promise) => promise.then((res) => res.data);

// Account-wide pages
export const getDashboard = () => data(api.get('/dashboard'));
export const getWorkloads = () => data(api.get('/workloads')).then((d) => d.workloads);
export const getRules = () => data(api.get('/rules')).then((d) => d.rules);

// Settings and policies
export const getSettings = () => data(api.get('/settings')); // { settings, defaults }
export const savePolicy = (policy) => data(api.put('/settings/policy', policy)).then((d) => d.settings);
export const savePricing = (pricing) => data(api.put('/settings/pricing', pricing)).then((d) => d.settings);
export const updateProfile = (name) => data(api.patch('/auth/me', { name })).then((d) => d.user);
export const changePassword = (body) => api.put('/auth/password', body);

// Fix Studio, compare and questions
export const getFixes = (scanId) => data(api.get(`/scans/${scanId}/fixes`)); // { fixable, manual }
export const previewFixes = (scanId, findingIds) => data(api.post(`/scans/${scanId}/fixes/preview`, { findingIds }));
export const compareScans = (base, target) => data(api.get('/scans/compare', { params: { base, target } }));
export const askAi = (scanId, question, history) => data(api.post(`/scans/${scanId}/ai/ask`, { question, history }));
