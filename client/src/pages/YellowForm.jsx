import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { Spinner, ErrorBox, Confirm } from '../ui.jsx';
import { DeadlineBanner } from '../ui2.jsx';
import { Picker, PeriodGrid, dateRange } from './YellowParts.jsx';

const TYPES = ['Co-curricular', 'Extra-curricular'];

export default function YellowForm() {
  const { code } = useParams();
  const nav = useNavigate();
  const [d, setD] = useState(null);
  const [f, setF] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState(false);

  const load = () => api(`/apps/${code}`).then((x) => {
    if (!x.permissions.can_edit) return nav(`/apps/${code}`, { replace: true });
    setD(x);
    const a = x.app;
    setF({ activity_type: a.activity_type, event_name: a.event_name, start_date: a.start_date, end_date: a.end_date, programme: a.programme, period_grid: x.period_grid, participants: x.participants });
  });
  useEffect(() => { load().catch((e) => setErr(e.message)); }, [code]); // eslint-disable-line

  if (err && !f) return <ErrorBox error={err} />;
  if (!f) return <Spinner />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const days = dateRange(f.start_date, f.end_date);
  const toggle = (day, p) => {
    const cur = f.period_grid[day] || [];
    setF({ ...f, period_grid: { ...f.period_grid, [day]: cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p] } });
  };
  const body = () => ({ ...f, period_grid: Object.fromEntries(Object.entries(f.period_grid).filter(([day]) => days.includes(day))), participant_ids: f.participants.map((p) => p.id) });
  const save = () => api(`/yellow/${code}`, { method: 'PUT', body: body() });
  const saveDraft = async () => { setBusy(true); setErr(''); try { await save(); await load(); } catch (e) { setErr(e.message); } setBusy(false); };
  const submit = async () => { await save(); await api(`/apps/${code}/submit`, { method: 'POST' }); nav(`/apps/${code}`); };
  const hasPeriods = days.some((day) => (f.period_grid[day] || []).length);
  const ready = f.activity_type && f.event_name && f.start_date && f.end_date && f.programme && f.participants.length > 0 && hasPeriods;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="rounded-lg border-2 border-yellow-400 bg-yellow-50 p-4">
        <h1 className="text-lg font-bold text-yellow-900">Yellow Form - Co-curricular / Extra-curricular ({code})</h1>
        <p className="text-xs text-yellow-800">Unlocked by permission letter {d.letter?.code}. {d.app.status === 'returned' && 'This form was returned - correct it and resubmit.'}</p>
      </div>
      <DeadlineBanner d={d.deadline} kind="yellow" />
      <div className="card grid gap-3 border-yellow-300 sm:grid-cols-2">
        <div><label className="label">Activity type</label><select className="input" value={f.activity_type} onChange={set('activity_type')}><option value="">Select...</option>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
        <div><label className="label">Event name</label><input className="input" value={f.event_name} onChange={set('event_name')} /></div>
        <div><label className="label">Start date</label><input type="date" className="input" value={f.start_date} onChange={set('start_date')} /></div>
        <div><label className="label">End date (resumption)</label><input type="date" className="input" value={f.end_date} onChange={set('end_date')} /></div>
        <div className="sm:col-span-2"><label className="label">Class / programme</label><input className="input" value={f.programme} onChange={set('programme')} /></div>
      </div>
      <div className="card space-y-2 border-yellow-300">
        <b className="text-sm">Participants ({f.participants.length}) - all under this one application</b>
        <div className="flex flex-wrap gap-2">
          {f.participants.map((p) => (
            <span key={p.id} className="rounded-full bg-yellow-100 px-3 py-1 text-xs">{p.name} ({p.username}){p.id !== d.app.student_id && <button className="ml-2 font-bold" aria-label="Remove" onClick={() => setF({ ...f, participants: f.participants.filter((x) => x.id !== p.id) })}>x</button>}</span>
          ))}
        </div>
        <Picker taken={f.participants.map((p) => p.id)} onAdd={(s) => setF({ ...f, participants: [...f.participants, s] })} />
      </div>
      <div className="card border-yellow-300"><b className="text-sm">Period grid</b><PeriodGrid days={days} grid={f.period_grid} toggle={toggle} /></div>
      <ErrorBox error={err} />
      <div className="flex flex-wrap justify-end gap-2">
        <button className="btn-light" onClick={saveDraft} disabled={busy}>{busy ? 'Saving...' : 'Save draft'}</button>
        <button className="btn" disabled={busy || !ready || d.deadline?.blocked} onClick={() => setAsk(true)}>Submit for approval</button>
      </div>
      {!ready && <p className="text-right text-xs text-slate-500">Fill every field, add participants and tick at least one period to submit.</p>}
      {ask && <Confirm title="Submit Yellow Form?" message="It goes to Dr Stephen R (Faculty In-charge), then Class Teacher, HOD and Coordinator. All participants are notified." confirmText="Submit" onCancel={() => setAsk(false)} onConfirm={async () => { try { await submit(); } catch (e) { setAsk(false); setErr(e.message); } }} />}
    </div>
  );
}
