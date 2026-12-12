import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { getErrorMessage, getFieldErrors } from '../utils/apiError';
import { AuthCard, TextField, SubmitButton } from '../components/AuthCard';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [busy, setBusy] = useState(false);

  // Already logged in? No need to see this page.
  if (user) return <Navigate to="/" replace />;

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function onSubmit(e) {
    e.preventDefault(); // stop the browser's default full-page form submit
    setBusy(true);
    setError('');
    setFieldErrors({});
    try {
      await login(form.email, form.password);
      // Go back to the page they originally wanted, or home.
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
      setFieldErrors(getFieldErrors(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Log in" subtitle="Welcome back to KubeSense">
      <form onSubmit={onSubmit} noValidate>
        <TextField label="Email" name="email" type="email" autoComplete="email"
          value={form.email} onChange={onChange} error={fieldErrors.email} required />
        <TextField label="Password" name="password" type="password" autoComplete="current-password"
          value={form.password} onChange={onChange} error={fieldErrors.password} required />
        {error && <p className="text-sm text-red-600 mb-4">{error}</p>}
        <SubmitButton busy={busy}>Log in</SubmitButton>
      </form>
      <p className="text-sm text-slate-500 mt-4">
        No account? <Link to="/register" className="text-blue-600 hover:underline">Create one</Link>
      </p>
    </AuthCard>
  );
}
