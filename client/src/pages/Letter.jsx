import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { Spinner, ErrorBox, Confirm } from '../ui.jsx';

export default function Letter() {
  const { code } = useParams();
  const nav = useNavigate();
  const [type, setType] = useState('blue');
  const [description, setDescription] = useState('');
  const [letter, setLetter] = useState('');
  const [loading, setLoading] = useState(!!code);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [ask, setAsk] = useState(false);
  const [source, setSource] = useState('');

  useEffect(() => {
    if (!code) return;
    api(`/apps/${code}`).then((d) => {
      if (!d.permissions.can_edit) return nav(`/apps/${code}`, { replace: true });
      setType(d.app.type); setDescription(d.app.description); setLetter(d.app.letter_text);
    }).catch((e) => setErr(e.message)).finally(() => setLoading(false));
  }, [code, nav]);

  const generate = async () => {
    setBusy('gen'); setErr('');
    try { const r = await api('/letters/generate', { method: 'POST', body: { type, description } }); setLetter(r.letter_text); setSource(r.source); }
    catch (e) { setErr(e.message); }
    setBusy('');
  };
  // Save (create or update) and return the application code.
  const save = async () => {
    if (code) { await api(`/letters/${code}`, { method: 'PUT', body: { description, letter_text: letter } }); return code; }
    return (await api('/letters', { method: 'POST', body: { type, description, letter_text: letter } })).code;
  };
  const saveDraft = async () => {
    setBusy('save'); setErr('');
    try { await save(); nav('/'); } catch (e) { setErr(e.message); setBusy(''); }
  };
  const submit = async () => {
    const c = await save();
    await api(`/apps/${c}/submit`, { method: 'POST' });
    nav(`/apps/${c}`);
  };

  if (loading) return <Spinner />;
  const accent = type === 'blue' ? 'border-blue-400 bg-blue-50' : 'border-yellow-400 bg-yellow-50';
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-lg font-bold">{code ? `Edit ${code}` : 'New permission letter'}</h1>
      <div className={`card border-2 ${accent} space-y-3`}>
        <div>
          <label className="label">Letter for</label>
          <select className="input" value={type} onChange={(e) => setType(e.target.value)} disabled={!!code}>
            <option value="blue">Blue Form - Medical Leave</option>
            <option value="yellow">Yellow Form - Co-curricular / Extra-curricular activity</option>
          </select>
        </div>
        <div>
          <label className="label">Describe your situation in plain language</label>
          <textarea className="input" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. I was unwell with fever and need permission for my absence..." />
          <p className="mt-1 text-xs text-slate-500">The AI only uses what you write here. Include dates and the reason yourself - it will not invent them.</p>
        </div>
        <button className="btn" onClick={generate} disabled={busy === 'gen' || description.trim().length < 10}>{busy === 'gen' ? 'Writing letter...' : letter ? 'Regenerate with AI' : 'Generate letter with AI'}</button>
      </div>
      <div className="card space-y-2">
        <label className="label">Permission letter (edit freely before submitting)</label>
        {source === 'template' && <p className="rounded bg-amber-50 p-2 text-xs text-amber-800">AI is unavailable right now, so a standard template was used with your own words. Please review and edit it before submitting.</p>}
        <textarea className="input font-serif" rows={14} value={letter} onChange={(e) => setLetter(e.target.value)} placeholder="Generate with AI above, or type your letter here." />
      </div>
      <ErrorBox error={err} />
      <div className="flex flex-wrap justify-end gap-2">
        <button className="btn-light" onClick={saveDraft} disabled={!!busy || !letter.trim()}>Save draft</button>
        <button className="btn" onClick={() => setAsk(true)} disabled={!!busy || letter.trim().length < 20}>Submit to Dr Stephen R</button>
      </div>
      {ask && <Confirm title="Submit permission letter?" message="It will go to Dr Stephen R, then the HOD. You cannot edit it after submitting." confirmText="Submit" onCancel={() => setAsk(false)} onConfirm={async () => { try { await submit(); } catch (e) { setAsk(false); setErr(e.message); } }} />}
    </div>
  );
}
