import { useState } from 'react';
import { api, fmt } from '../api.js';
import { ErrorBox } from '../ui.jsx';

// Shown only to HOD / Coordinator. The backend also refuses to send this data to anyone else.
export default function Summary({ code, summary, reached, onDone }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const run = async () => {
    setBusy(true); setErr('');
    try { await api(`/apps/${code}/summary`, { method: 'POST' }); await onDone(); } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  return (
    <div className="card h-fit border-purple-300 bg-purple-50">
      <h2 className="mb-2 font-semibold">AI summary <span className="text-xs font-normal text-slate-500">(HOD / Coordinator only)</span></h2>
      {summary?.status === 'ok' && <><pre className="whitespace-pre-wrap font-sans text-sm">{summary.content}</pre><p className="mt-2 text-xs text-slate-500">{summary.model === 'rule-based fallback' ? 'Rule-based summary (AI unavailable)' : 'AI summary'} generated {fmt(summary.created_at)} from stored data only. Always check the original application.</p></>}
      {summary?.status === 'error' && <ErrorBox error={`AI summary failed: ${summary.error}. The application still works - review the original details.`} />}
      {!summary && <p className="text-sm text-slate-600">{reached ? 'No summary yet.' : 'A summary is generated when the application reaches the HOD.'}</p>}
      <ErrorBox error={err} />
      {reached && <button className="btn-light mt-3" onClick={run} disabled={busy}>{busy ? 'Generating...' : summary ? (summary.status === 'error' ? 'Retry' : 'Regenerate') : 'Generate summary'}</button>}
    </div>
  );
}
