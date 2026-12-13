import Icon from './Icon';

// Shared layout and inputs for the Login and Register pages.

const POINTS = [
  ['scan', 'Find risky settings before they reach a cluster'],
  ['fix', 'Preview safe fixes and see the new score'],
  ['cost', 'Estimate what each workload costs per month'],
];

export function AuthCard({ title, subtitle, children }) {
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="hidden flex-col justify-center bg-[#0e1a2b] p-14 text-white lg:flex">
        <p className="flex items-center gap-2 text-lg font-semibold"><Icon name="workloads" className="h-7 w-7" /> KubeSense</p>
        <h2 className="mt-10 max-w-md text-4xl font-semibold leading-tight tracking-tight">Check your Kubernetes YAML before you deploy it.</h2>
        <ul className="mt-8 space-y-4 text-[#c5d3e6]">
          {POINTS.map(([icon, text]) => <li key={text} className="flex items-center gap-3"><Icon name={icon} /> {text}</li>)}
        </ul>
      </section>
      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </section>
    </main>
  );
}

export function TextField({ label, error, ...inputProps }) {
  return (
    <label className="mb-4 block">
      <span className="label">{label}</span>
      <input {...inputProps} aria-invalid={Boolean(error)} className={`input mt-1 ${error ? 'border-critical' : ''}`} />
      {error && <span className="mt-1 block text-xs text-bad-ink">{error}</span>}
    </label>
  );
}

export function SubmitButton({ busy, children }) {
  return <button type="submit" disabled={busy} className="btn-primary w-full">{busy ? 'Please wait…' : children}</button>;
}
