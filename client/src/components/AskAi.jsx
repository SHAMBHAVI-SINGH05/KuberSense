import { useState } from 'react';
import { askAi } from '../api/insights';
import { getErrorMessage } from '../utils/apiError';
import { ErrorBox, Section } from './ui';

const SUGGESTIONS = ['What should I fix first?', 'Why is my security score low?', 'How can I reduce the cost?'];

// A small chat about this scan. Messages live only on this page; they are not saved.
export default function AskAi({ scanId, onRule }) {
  const [messages, setMessages] = useState([]); // [{ role, text, relatedRuleIds? }]
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function send(text) {
    if (busy || text.trim().length < 3) return;
    // The AI has no memory, so the last few messages are sent with each question.
    const history = messages.slice(-6).map((m) => ({ role: m.role, text: m.text }));
    setMessages([...messages, { role: 'user', text }]);
    setQuestion('');
    setError('');
    setBusy(true);
    try {
      const { answer, relatedRuleIds } = await askAi(scanId, text, history);
      setMessages((list) => [...list, { role: 'assistant', text: answer, relatedRuleIds }]);
    } catch (err) {
      setError(getErrorMessage(err));
      setMessages((list) => list.slice(0, -1)); // give the question back, so it can be sent again
      setQuestion(text);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title="Ask about this scan" hint="AI answers use only this report. Check them before changing anything." className="no-print">
      {messages.length === 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => <button key={s} type="button" disabled={busy} onClick={() => send(s)} className="btn">{s}</button>)}
        </div>
      )}

      <div aria-live="polite" className="space-y-3">
        {messages.map((m, i) => (
          <div key={i} className={`w-fit max-w-[85%] rounded-xl px-4 py-2.5 text-sm leading-relaxed ${m.role === 'user' ? 'ml-auto bg-accent-soft' : 'bg-raised'}`}>
            <p className="whitespace-pre-wrap">{m.text}</p>
            {m.relatedRuleIds?.length > 0 && (
              <p className="mt-2 flex flex-wrap gap-3 text-xs">
                {m.relatedRuleIds.map((id) => <button key={id} type="button" onClick={() => onRule(id)} className="link">Show {id}</button>)}
              </p>
            )}
          </div>
        ))}
        {busy && <p className="text-sm text-muted">Thinking…</p>}
        {error && <ErrorBox message={error} />}
      </div>

      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); send(question); }}>
        <input value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={500} className="input"
          placeholder="Ask a question" aria-label="Your question" />
        <button type="submit" disabled={busy || question.trim().length < 3} className="btn-primary">Ask</button>
      </form>
    </Section>
  );
}
