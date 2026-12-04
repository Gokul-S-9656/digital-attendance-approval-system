import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { Spinner, ErrorBox, Confirm } from '../ui.jsx';
import { DeadlineBanner } from '../ui2.jsx';

const days = (a, b) => (a && b ? Math.round((Date.parse(b) - Date.parse(a)) / 86400000) : 0);

export default function BlueForm() {
  const { code } = useParams();
  const nav = useNavigate();
  const [d, setD] = useState(null);
  const [f, setF] = useState(null);
  const [teachers, setTeachers] = useState([]);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState(false);

  const load = () => api(`/apps/${code}`).then((x) => {
    if (!x.permissions.can_edit) return nav(`/apps/${code}`, { replace: true });
    setD(x);
    const a = x.app;
    setF({ programme: a.programme, reason: a.reason, absence_date: a.absence_date, resumption_date: a.resumption_date, rows: x.rows.map((r) => ({ subject: r.subject, teacher_id: r.teacher_id, period: r.period })) });
  });
  useEffect(() => {
    load().catch((e) => setErr(e.message));
    api('/people/teachers').then(setTeachers).catch((e) => setErr(e.message));
  }, [code]); // eslint-disable-line

  if (err && !f) return <ErrorBox error={err} />;
  if (!f) return <Spinner />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setRow = (i, k, v) => setF({ ...f, rows: f.rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)) });
  const total = Math.max(0, days(f.absence_date, f.resumption_date));
  const save = () => api(`/blue/${code}`, { method: 'PUT', body: f });
  const saveDraft = async () => { setBusy(true); setErr(''); try { await save(); await load(); setErr(''); } catch (e) { setErr(e.message); } setBusy(false); };
  const submit = async () => { await save(); await api(`/apps/${code}/submit`, { method: 'POST' }); nav(`/apps/${code}`); };
  const ready = f.programme && f.reason && f.absence_date && f.resumption_date && total > 0 && f.rows.length > 0 && f.rows.every((r) => r.subject && r.teacher_id && r.period);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="rounded-lg border-2 border-blue-400 bg-blue-50 p-4">
        <h1 className="text-lg font-bold text-blue-900">Blue Form - Medical Leave ({code})</h1>
        <p className="text-xs text-blue-800">Unlocked by permission letter {d.letter?.code}. {d.app.status === 'returned' && 'This form was returned - correct it and resubmit.'}</p>
      </div>
      <DeadlineBanner d={d.deadline} kind="blue" />
      <div className="card grid gap-3 border-blue-200 sm:grid-cols-2">
        <div><label className="label">Student name</label><input className="input bg-slate-100" value={d.app.student_name} readOnly /></div>
        <div><label className="label">Register number</label><input className="input bg-slate-100" value={d.app.register_number} readOnly /></div>
        <div className="sm:col-span-2"><label className="label">Class / programme</label><input className="input" value={f.programme} onChange={set('programme')} placeholder="e.g. your class and programme" /></div>
        <div className="sm:col-span-2"><label className="label">Medical reason</label><textarea className="input" rows={3} value={f.reason} onChange={set('reason')} /></div>
        <div><label className="label">Date of absence</label><input type="date" className="input" value={f.absence_date} onChange={set('absence_date')} /></div>
        <div><label className="label">Date of resumption</label><input type="date" className="input" value={f.resumption_date} onChange={set('resumption_date')} /></div>
        <div><label className="label">Total days (auto)</label><input className="input bg-slate-100" value={total} readOnly /></div>
      </div>
      <div className="card space-y-2 border-blue-200">
        <div className="flex items-center justify-between"><b className="text-sm">Subjects missed</b><button className="btn-light" onClick={() => setF({ ...f, rows: [...f.rows, { subject: '', teacher_id: '', period: '' }] })}>+ Add row</button></div>
        {f.rows.length === 0 && <p className="text-sm text-slate-500">Add at least one subject row.</p>}
        {f.rows.map((r, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[1fr_1fr_8rem_auto]">
            <input className="input" placeholder="Subject" value={r.subject} onChange={(e) => setRow(i, 'subject', e.target.value)} />
            <select className="input" value={r.teacher_id} onChange={(e) => setRow(i, 'teacher_id', Number(e.target.value))}>
              <option value="">Subject teacher...</option>
              {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}{t.is_demo ? ' (demo)' : ''}</option>)}
            </select>
            <input className="input" placeholder="Period" value={r.period} onChange={(e) => setRow(i, 'period', e.target.value)} />
            <button className="btn-light" onClick={() => setF({ ...f, rows: f.rows.filter((_, j) => j !== i) })}>Remove</button>
          </div>
        ))}
      </div>
      <ErrorBox error={err} />
      <div className="flex flex-wrap justify-end gap-2">
        <button className="btn-light" onClick={saveDraft} disabled={busy}>{busy ? 'Saving...' : 'Save draft'}</button>
        <button className="btn" disabled={busy || !ready || d.deadline?.blocked} onClick={() => setAsk(true)}>Submit for approval</button>
      </div>
      {!ready && <p className="text-right text-xs text-slate-500">Fill every field (resumption after absence) and every row to submit.</p>}
      {ask && <Confirm title="Submit Blue Form?" message="It goes to the subject teachers first, then Dr Stephen R, the HOD and the Coordinator." confirmText="Submit" onCancel={() => setAsk(false)} onConfirm={async () => { try { await submit(); } catch (e) { setAsk(false); setErr(e.message); } }} />}
    </div>
  );
}
