import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { api } from '../api.js';
import { ErrorBox } from '../ui.jsx';

export default function Profile() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ current: '', next: '', confirm: '' });
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setOk('');
    if (f.next !== f.confirm) return setErr('New password and confirmation do not match');
    setBusy(true);
    try { await api('/auth/password', { method: 'POST', body: { current: f.current, next: f.next } }); setOk('Password changed.'); setF({ current: '', next: '', confirm: '' }); }
    catch (x) { setErr(x.message); }
    setBusy(false);
  };
  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-lg font-bold">Profile</h1>
      <div className="card text-sm">
        <div><span className="label">Name</span>{user.name}</div>
        <div className="mt-2"><span className="label">{user.role === 'student' ? 'Register number' : 'Username'} (cannot be changed)</span>{user.username}</div>
        <div className="mt-2"><span className="label">Role</span>{user.title || user.role}</div>
      </div>
      <form onSubmit={submit} className="card space-y-3">
        <b className="text-sm">Change password</b>
        <div><label className="label">Current password</label><input className="input" type="password" value={f.current} onChange={set('current')} required /></div>
        <div><label className="label">New password (min 6 characters)</label><input className="input" type="password" value={f.next} onChange={set('next')} required minLength={6} /></div>
        <div><label className="label">Confirm new password</label><input className="input" type="password" value={f.confirm} onChange={set('confirm')} required /></div>
        <ErrorBox error={err} />
        {ok && <p className="rounded border border-green-300 bg-green-50 p-2 text-sm text-green-700">{ok}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Saving...' : 'Change password'}</button>
      </form>
      <button className="btn-light" onClick={async () => { await logout(); nav('/login'); }}>Logout</button>
    </div>
  );
}
