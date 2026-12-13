import { useEffect, useState } from 'react';
import { changePassword, getSettings, savePricing, updateProfile } from '../api/insights';
import { useAuth } from '../hooks/useAuth';
import { useFetch } from '../hooks/useFetch';
import { useUi } from '../context/UiContext';
import { getErrorMessage, getFieldErrors } from '../utils/apiError';
import { TextField } from '../components/AuthCard';
import { ErrorBox, Loading, NumberField, PageHeader, Section } from '../components/ui';

// Runs a save, and keeps the "busy" and "error" state for one form.
function useSave() {
  const { toast } = useUi();
  const [state, setState] = useState({ busy: false, error: '', fields: {} });
  async function save(action, message) {
    setState({ busy: true, error: '', fields: {} });
    try {
      await action();
      toast(message);
      setState({ busy: false, error: '', fields: {} });
      return true;
    } catch (err) {
      const fields = getFieldErrors(err);
      setState({ busy: false, fields, error: Object.keys(fields).length ? '' : getErrorMessage(err) });
      return false;
    }
  }
  return { ...state, save };
}

function ProfileForm() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user.name);
  const { busy, error, fields, save } = useSave();
  return (
    <Section title="Profile">
      <form onSubmit={(e) => { e.preventDefault(); save(async () => setUser(await updateProfile(name)), 'Profile saved'); }}>
        <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} error={fields.name} required />
        <TextField label="Email" value={user.email} disabled readOnly />
        {error && <div className="mb-4"><ErrorBox message={error} /></div>}
        <button type="submit" disabled={busy} className="btn-primary">Save profile</button>
      </form>
    </Section>
  );
}

const EMPTY_PASSWORDS = { currentPassword: '', newPassword: '' };

function PasswordForm() {
  const [form, setForm] = useState(EMPTY_PASSWORDS);
  const { busy, error, fields, save } = useSave();
  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  async function onSubmit(e) {
    e.preventDefault();
    if (await save(() => changePassword(form), 'Password changed')) setForm(EMPTY_PASSWORDS);
  }
  return (
    <Section title="Password">
      <form onSubmit={onSubmit} noValidate>
        <TextField label="Current password" name="currentPassword" type="password" autoComplete="current-password" value={form.currentPassword} onChange={onChange} error={fields.currentPassword} />
        <TextField label="New password (at least 8 characters)" name="newPassword" type="password" autoComplete="new-password" value={form.newPassword} onChange={onChange} error={fields.newPassword} />
        {error && <div className="mb-4"><ErrorBox message={error} /></div>}
        <button type="submit" disabled={busy} className="btn-primary">Change password</button>
      </form>
    </Section>
  );
}

function PricingForm({ settings, defaults }) {
  const [form, setForm] = useState(settings.pricing);
  const { busy, error, fields, save } = useSave();
  const set = (key) => (value) => setForm({ ...form, [key]: value });
  useEffect(() => setForm(settings.pricing), [settings]);

  function onSubmit(e) {
    e.preventDefault();
    const pricing = { cpuPerCoreHour: Number(form.cpuPerCoreHour), memoryPerGiBHour: Number(form.memoryPerGiBHour) };
    save(() => savePricing(pricing), 'Prices saved. New scans will use them.');
  }
  return (
    <Section title="Prices" hint="Used for cost estimates. The defaults are examples, not a cloud provider's quote.">
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberField label="One CPU core for one hour" unit="USD" min="0" max="100" step="any" required value={form.cpuPerCoreHour} onChange={set('cpuPerCoreHour')} />
          <NumberField label="One GiB of memory for one hour" unit="USD" min="0" max="100" step="any" required value={form.memoryPerGiBHour} onChange={set('memoryPerGiBHour')} />
        </div>
        {(error || Object.keys(fields).length > 0) && <ErrorBox message={error || Object.values(fields).join('. ')} />}
        <div className="flex gap-2">
          <button type="submit" disabled={busy} className="btn-primary">Save prices</button>
          <button type="button" onClick={() => setForm(defaults.pricing)} className="btn">Use defaults</button>
        </div>
      </form>
    </Section>
  );
}

export default function Settings() {
  const { theme, setTheme } = useUi();
  const { data, error, reload } = useFetch(getSettings);

  return (
    <div className="space-y-5">
      <PageHeader title="Settings" />
      <Section title="Appearance">
        <div role="radiogroup" aria-label="Theme" className="flex gap-2">
          {['light', 'dark'].map((t) => (
            <button key={t} type="button" role="radio" aria-checked={theme === t} onClick={() => setTheme(t)}
              className={`btn capitalize ${theme === t ? '!border-accent text-accent' : ''}`}>{t}</button>
          ))}
        </div>
      </Section>
      {error && <ErrorBox message={error} onRetry={reload} />}
      {!data && !error && <Loading />}
      {data && <PricingForm settings={data.settings} defaults={data.defaults} />}
      <div className="grid items-start gap-5 lg:grid-cols-2"><ProfileForm /><PasswordForm /></div>
    </div>
  );
}
