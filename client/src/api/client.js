import axios from 'axios';

// One shared axios instance for the whole app.
// Local development defaults to '/api' and the Vite proxy forwards to Express.
// In production, '/api' is rewritten by Vercel to the Render service. Keeping
// this path same-origin preserves the app's HttpOnly SameSite=Strict cookie.
// withCredentials → the browser sends/receives our httpOnly auth cookie.
const apiBaseUrl = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

const api = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
});

export default api;
