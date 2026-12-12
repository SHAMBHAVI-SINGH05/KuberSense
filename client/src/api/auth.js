import api from './client';

// Each function returns just the user object from the server's { user } response.
export async function register({ name, email, password }) {
  const res = await api.post('/auth/register', { name, email, password });
  return res.data.user;
}

export async function login({ email, password }) {
  const res = await api.post('/auth/login', { email, password });
  return res.data.user;
}

export async function logout() {
  await api.post('/auth/logout');
}

// Asks "who am I?" — works only if the browser has a valid auth cookie.
export async function me() {
  const res = await api.get('/auth/me');
  return res.data.user;
}
