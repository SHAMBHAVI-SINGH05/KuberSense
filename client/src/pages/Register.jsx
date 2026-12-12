import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { getErrorMessage, getFieldErrors } from '../utils/apiError';
import { AuthCard, TextField, SubmitButton } from '../components/AuthCard';

export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setFieldErrors({});
    try {
      await register(form); // the server logs us in straight away (sets the cookie)
      navigate('/', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
      setFieldErrors(getFieldErrors(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Create account" subtitle="Start scanning your Kubernetes YAML">
      <form onSubmit={onSubmit} noValidate>
        <TextField label="Name" name="name" autoComplete="name"
          value={form.name} onChange={onChange} error={fieldErrors.name} required />
        <TextField label="Email" name="email" type="email" autoComplete="email"
          value={form.email} onChange={onChange} error={fieldErrors.email} required />
        <TextField label="Password (min 8 characters)" name="password" type="password" autoComplete="new-password"
          value={form.password} onChange={onChange} error={fieldErrors.password} required />
        {error && <p className="text-sm text-red-600 mb-4">{error}</p>}
        <SubmitButton busy={busy}>Create account</SubmitButton>
      </form>
      <p className="text-sm text-slate-500 mt-4">
        Already have an account? <Link to="/login" className="text-blue-600 hover:underline">Log in</Link>
      </p>
    </AuthCard>
  );
}
