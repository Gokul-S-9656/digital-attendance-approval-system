import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { ErrorBox } from '../ui.jsx';

const DEMO = [
  ['2548403', 'Alex Mathew Shaji (student)'], ['2548411', 'Gokul S (student)'], ['2548429', 'Teena Tom (student)'],
  ['stephen.r', 'Dr Stephen R (Faculty In-charge + Class Teacher)'], ['vinay.k', 'Dr Vinay K. (HOD)'],
  ['dayana.david', 'Dayana David (Coordinator)'], ['demo.teacher1', 'Demo Subject Teacher 1'], ['demo.teacher2', 'Demo Subject Teacher 2'],
];

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [u, setU] = useState('');
  const [p, setP] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await login(u.trim(), p); nav('/'); } catch (x) { setErr(x.message); setBusy(false); }
  };
  return (
    <div className="mx-auto max-w-md p-4 pt-10">
      <h1 className="mb-1 text-xl font-bold">CHRIST (Deemed to be University)</h1>
      <p className="mb-4 text-sm text-slate-600">Digital Attendance & Approval System - Blue Form &amp; Yellow Form</p>
      <form onSubmit={go} className="card space-y-3">
        <div><label className="label">Username / register number</label><input className="input" value={u} onChange={(e) => setU(e.target.value)} autoFocus required /></div>
        <div><label className="label">Password</label><input className="input" type="password" value={p} onChange={(e) => setP(e.target.value)} required /></div>
        <ErrorBox error={err} />
        <button className="btn w-full" disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</button>
      </form>
      <div className="card mt-4 text-xs">
        <b>Demo logins</b> (password = username; tap to fill)
        <ul className="mt-2 space-y-1">
          {DEMO.map(([un, label]) => (
            <li key={un}><button type="button" className="text-left text-blue-700 underline" onClick={() => { setU(un); setP(un); }}>{un}</button> - {label}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
