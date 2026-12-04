import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { api } from '../api.js';
import { Spinner, Empty, ErrorBox } from '../ui.jsx';
import AppRow from './AppRow.jsx';

function Student() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { api('/dashboard/student').then(setD).catch((e) => setErr(e.message)); }, []);
  if (err) return <ErrorBox error={err} />;
  if (!d) return <Spinner />;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h1 className="text-lg font-bold">My applications</h1><Link className="btn" to="/letters/new">+ New permission letter</Link></div>
      <p className="text-xs text-slate-500">Step 1: write a permission letter. Once the HOD approves it, the matching Blue / Yellow Form unlocks.</p>
      {d.warnings.map((w) => <p key={w.code} className="rounded border border-amber-300 bg-amber-50 p-2 text-sm text-amber-800">Deadline approaching: {w.code} must be submitted by {w.deadline} ({w.days_left} day(s) left).</p>)}
      {d.items.length === 0 ? <Empty>Nothing yet. Create a permission letter to get started.</Empty> : <ul className="space-y-2">{d.items.map((it) => <AppRow key={it.code} it={it} />)}</ul>}
    </div>
  );
}

function Overview() {
  const [o, setO] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  const load = () => api('/overview').then(setO).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  const grant = async (code) => {
    if (!window.confirm(`Grant a deadline exception for ${code}? This is recorded under your name.`)) return;
    setBusy(code);
    try { await api(`/apps/${code}/exception`, { method: 'POST', body: {} }); await load(); } catch (e) { setErr(e.message); }
    setBusy('');
  };
  if (err) return <ErrorBox error={err} />;
  if (!o) return <Spinner />;
  const names = { letter: 'Permission letters', blue: 'Blue Forms', yellow: 'Yellow Forms' };
  return (
    <div className="space-y-3 border-t pt-4">
      <h2 className="font-bold">Coordinator overview</h2>
      <div className="grid gap-2 sm:grid-cols-3">
        {Object.keys(names).map((k) => (
          <div key={k} className="card text-sm"><b>{names[k]}</b>
            <div className="mt-1 flex flex-wrap gap-3"><span>Pending: <b>{o.counts[k].pending}</b></span><span>Approved: <b>{o.counts[k].approved}</b></span><span>Rejected/Returned: <b>{o.counts[k].rejected}</b></span></div>
          </div>
        ))}
      </div>
      {o.blocked.length > 0 && (
        <div className="card"><b className="text-sm">Drafts blocked by deadline</b>
          <ul className="mt-2 space-y-1 text-sm">{o.blocked.map((b) => (
            <li key={b.code} className="flex flex-wrap items-center gap-2"><span>{b.code} - {b.student_name} (deadline {b.deadline})</span>
              <button className="btn-light" disabled={busy === b.code} onClick={() => grant(b.code)}>Grant exception</button></li>))}</ul>
        </div>
      )}
      <h3 className="text-sm font-bold">All applications</h3>
      {o.all.length === 0 ? <Empty>No submitted applications yet.</Empty> : (
        <ul className="space-y-2">{o.all.map((a) => <AppRow key={a.code} it={{ ...a, initiator: false }} showStudent />)}</ul>
      )}
    </div>
  );
}

function Inbox() {
  const { user } = useAuth();
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { api('/dashboard/inbox').then(setD).catch((e) => setErr(e.message)); }, []);
  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold">Awaiting your action</h1>
      <ErrorBox error={err} />
      {!d && !err ? <Spinner /> : d && (d.items.length === 0 ? <Empty>Nothing is waiting for you.</Empty> : <ul className="space-y-2">{d.items.map((it) => <AppRow key={it.code} it={{ ...it, initiator: false }} showStudent />)}</ul>)}
      {user.role === 'coordinator' && <Overview />}
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  return user.role === 'student' ? <Student /> : <Inbox />;
}
