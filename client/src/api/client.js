import axios from 'axios';

// One shared axios instance for the whole app.
// baseURL '/api' → the Vite proxy forwards it to Express (port 5000).
// withCredentials → the browser sends/receives our httpOnly auth cookie.
const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
});

export default api;
