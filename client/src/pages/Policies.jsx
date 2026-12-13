import { useEffect, useState } from 'react';
import { getRules, getSettings, savePolicy } from '../api/insights';
import { useFetch } from '../hooks/useFetch';
import { useUi } from '../context/UiContext';
import { getErrorMessage } from '../utils/apiError';
import { CATEGORIES } from '../utils/format';
import SeverityBadge from '../components/SeverityBadge';
import { ErrorBox, Loading, NumberField, PageHeader, Section, Toggle } from '../components/ui';

const LIMITS = [
  ['minReplicas', 'Minimum replicas', 'copies', '1'],
  ['maxCpuRequestCores', 'CPU per container', 'cores', 'any'],
  ['maxMemoryRequestGiB', 'Memory per container', 'GiB', 'any'],
  ['maxTotalCpuCores', 'CPU per workload', 'cores', 'any'],
  ['maxTotalMemoryGiB', 'Memory per workload', 'GiB', 'any'],
];

const toForm = (s) => ({
  thresholds: { ...s.thresholds },
  disabledRules: [...s.disabledRules],
  gate: { ...s.gate, maxMonthlyCost: s.gate.maxMonthlyCost ?? '' },
});

export default function Policies() {
  const { toast } = useUi();
  const { data, error, reload } = useFetch(() => Promise.all([getSettings(), getRules()])
    .then(([s, rules]) => ({ ...s, rules })));
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    if (data) setForm(toForm(data.settings));
  }, [data]);

  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!form) return <Loading />;

  const setGate = (key) => (value) => setForm({ ...form, gate: { ...form.gate, [key]: value } });
  const setLimit = (key) => (value) => setForm({ ...form, thresholds: { ...form.thresholds, [key]: value } });
  const setRule = (id) => (on) => setForm({
    ...form, disabledRules: on ? form.disabledRules.filter((r) => r !== id) : [...form.disabledRules, id],
  });

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setSaveError('');
    try {
      // Number inputs give text ("70"); the API expects real numbers.
      await savePolicy({
        thresholds: Object.fromEntries(Object.entries(form.thresholds).map(([k, v]) => [k, Number(v)])),
        disabledRules: form.disabledRules,
        gate: {
          minScore: Number(form.gate.minScore),
          blockCritical: form.gate.blockCritical,
          blockHigh: form.gate.blockHigh,
          maxMonthlyCost: form.gate.maxMonthlyCost === '' ? null : Number(form.gate.maxMonthlyCost),
        },
      });
      toast('Policy saved. New scans will use it.');
    } catch (err) {
      const details = err.response?.data?.error?.details;
      setSaveError(details?.length ? details.map((d) => `${d.field}: ${d.message}`).join('. ') : getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <PageHeader title="Policies" subtitle="Decide what counts as a problem and when a configuration is ready to deploy. Changes apply to new scans; saved reports stay as they were.">
        <button type="button" onClick={() => setForm(toForm(data.defaults))} className="btn">Use defaults</button>
        <button type="submit" disabled={busy} className="btn-primary">{busy ? 'Saving…' : 'Save policy'}</button>
      </PageHeader>
      {saveError && <ErrorBox message={saveError} />}

      <Section title="Deploy gate" hint="Every scan passes or fails these checks">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-4">
            <NumberField label="Minimum health score" unit="out of 100" min="0" max="100" step="1" required value={form.gate.minScore} onChange={setGate('minScore')} />
            <NumberField label="Monthly budget (optional)" unit="USD" min="0" step="any" placeholder="No limit" value={form.gate.maxMonthlyCost} onChange={setGate('maxMonthlyCost')} />
          </div>
          <div className="space-y-4">
            <Toggle checked={form.gate.blockCritical} onChange={setGate('blockCritical')} label="Fail on critical issues" hint="For example, a privileged container" />
            <Toggle checked={form.gate.blockHigh} onChange={setGate('blockHigh')} label="Fail on high issues" hint="For example, a hard-coded password" />
          </div>
        </div>
      </Section>

      <Section title="Limits" hint="A finding is reported when a configuration goes past these">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {LIMITS.map(([key, label, unit, step]) => (
            <NumberField key={key} label={label} unit={unit} step={step} min={step === '1' ? 1 : 0} required value={form.thresholds[key]} onChange={setLimit(key)} />
          ))}
        </div>
      </Section>

      <Section title="Rules" hint="Switched-off rules are skipped, and the report says so">
        <div className="space-y-6">
          {CATEGORIES.map((category) => (
            <div key={category}>
              <h3 className="mb-3 text-sm font-medium text-muted">{category}</h3>
              <ul className="space-y-3">
                {data.rules.filter((r) => r.category === category).map((r) => (
                  <li key={r.id} className="flex items-start justify-between gap-3">
                    <Toggle checked={!form.disabledRules.includes(r.id)} onChange={setRule(r.id)} label={r.title} hint={r.id} />
                    <SeverityBadge severity={r.severity} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>
    </form>
  );
}
