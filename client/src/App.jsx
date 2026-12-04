import { useEffect, useState } from 'react';
import { Routes, Route, Navigate, Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import { api } from './api.js';
import { Spinner } from './ui.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Letter from './pages/Letter.jsx';
import BlueForm from './pages/BlueForm.jsx';
import YellowForm from './pages/YellowForm.jsx';
import Detail from './pages/Detail.jsx';
import Notifications from './pages/Notifications.jsx';
import Profile from './pages/Profile.jsx';

function Bell() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const load = () => api('/notifications/unread-count').then((r) => setN(r.unread)).catch(() => {});
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, []);
  return (
    <Link to="/notifications" className="relative px-2 text-xl" title="Notifications" aria-label="Notifications">
      🔔{n > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white">{n}</span>}
    </Link>
  );
}

function Shell({ children }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const link = ({ isActive }) => `rounded px-2 py-1 text-sm ${isActive ? 'bg-white/20' : 'hover:bg-white/10'}`;
  return (
    <div className="min-h-screen">
      <header className="bg-slate-800 text-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-2 p-3">
          <b className="mr-2">CHRIST Attendance</b>
          <NavLink to="/" end className={link}>Dashboard</NavLink>
          {user.role === 'student' && <NavLink to="/letters/new" className={link}>New letter</NavLink>}
          <span className="flex-1" />
          <Bell />
          <NavLink to="/profile" className={link}>{user.name}</NavLink>
          <button className="rounded px-2 py-1 text-sm hover:bg-white/10" onClick={async () => { await logout(); nav('/login'); }}>Logout</button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl p-3 sm:p-5">{children}</main>
    </div>
  );
}

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!user) return <Routes><Route path="/login" element={<Login />} /><Route path="*" element={<Navigate to="/login" replace />} /></Routes>;
  const student = user.role === 'student';
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/letters/new" element={student ? <Letter /> : <Navigate to="/" />} />
        <Route path="/letters/:code/edit" element={student ? <Letter /> : <Navigate to="/" />} />
        <Route path="/blue/:code/edit" element={student ? <BlueForm /> : <Navigate to="/" />} />
        <Route path="/yellow/:code/edit" element={student ? <YellowForm /> : <Navigate to="/" />} />
        <Route path="/apps/:code" element={<Detail />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Shell>
  );
}
