import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import YamlEditor from '../components/YamlEditor';
import { createScan } from '../api/scans';
import { getErrorMessage } from '../utils/apiError';
import { SAMPLES } from '../utils/sampleYaml';
import { PageHeader } from '../components/ui';

const MAX_FILE_BYTES = 1024 * 1024; // same 1 MB limit as the server

export default function NewScan() {
  const navigate = useNavigate();
  const editorRef = useRef(null);
  const fileInputRef = useRef(null);

  const [yaml, setYaml] = useState('');
  const [title, setTitle] = useState('');
  const [source, setSource] = useState('paste');
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState(null); // { message, details: [{ line, col, message }] }
  const [busy, setBusy] = useState(false);

  // Upload: read the file in the browser and put its text in the editor,
  // so the user can review and edit it before scanning.
  async function onFile(e) {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow choosing the same file again
    if (!file) return;
    setError(null);

    if (!/\.ya?ml$/i.test(file.name)) {
      setError({ message: 'Please choose a .yaml or .yml file.' });
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError({ message: 'File is larger than 1 MB.' });
      return;
    }
    setYaml(await file.text());
    setSource('upload');
    setFileName(file.name);
    if (!title) setTitle(file.name);
  }

  function onExample(sample) {
    setYaml(sample.yaml);
    setTitle(sample.title);
    setSource('paste');
    setFileName('');
    setError(null);
  }

  function onEdit(value) {
    setYaml(value);
    if (error) setError(null);
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (!yaml.trim()) {
      setError({ message: 'Paste or upload some YAML first.' });
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const scan = await createScan({ yaml, title, source, fileName });
      navigate(`/scans/${scan.id}`);
    } catch (err) {
      setError({ message: getErrorMessage(err), details: err.response?.data?.error?.details || [] });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <PageHeader title="New scan"
        subtitle="Paste Kubernetes YAML or upload a file. It is only read, never applied to a cluster." />

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex-1 min-w-60">
          <span className="label">Title (optional)</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            placeholder="e.g. payments-service prod"
            className="input mt-1"
          />
        </label>
        <input ref={fileInputRef} type="file" accept=".yaml,.yml" onChange={onFile} className="hidden" />
        <button type="button" onClick={() => fileInputRef.current.click()}
          className="btn">
          Upload file
        </button>
        <select value="" onChange={(e) => onExample(SAMPLES[e.target.value])} aria-label="Load an example" className="input !w-auto">
          <option value="" disabled>Load an example</option>
          {SAMPLES.map((s, i) => <option key={s.title} value={i}>{s.title}</option>)}
        </select>
      </div>

      {fileName && <p className="text-xs text-muted">Loaded from file: {fileName} (you can edit it below)</p>}

      <YamlEditor ref={editorRef} value={yaml} onChange={onEdit} />

      {error && (
        <div className="rounded-lg bg-bad-soft p-4 text-sm text-bad-ink">
          <p className="font-medium">{error.message}</p>
          {error.details?.length > 0 && (
            <ul className="mt-2 space-y-1">
              {error.details.map((d, i) => (
                <li key={i}>
                  {d.line ? (
                    <button type="button" onClick={() => editorRef.current?.goToLine(d.line)}
                      className="underline font-mono mr-2">
                      Line {d.line}{d.col ? `:${d.col}` : ''}
                    </button>
                  ) : null}
                  {d.field ? `${d.field}: ` : ''}{d.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <button type="submit" disabled={busy}
        className="btn-primary">
        {busy ? 'Scanning…' : 'Scan YAML'}
      </button>
    </form>
  );
}
