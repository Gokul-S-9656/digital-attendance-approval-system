import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, fmt } from '../api.js';
import { Spinner, Empty, ErrorBox } from '../ui.jsx';

export default function Notifications() {
  const [items, setItems] = useState(null);
  const [err, setErr] = useState('');
  const nav = useNavigate();
  const load = () => api('/notifications').then((r) => setItems(r.items)).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  const open = async (n) => {
    if (!n.is_read) await api(`/notifications/${n.id}/read`, { method: 'POST' }).catch(() => {});
    if (n.link) nav(n.link); else load();
  };
  const readAll = async () => { await api('/notifications/read-all', { method: 'POST' }); load(); };
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between"><h1 className="text-lg font-bold">Notifications</h1><button className="btn-light" onClick={readAll}>Mark all read</button></div>
      <ErrorBox error={err} />
      {!items && !err ? <Spinner /> : items && (items.length === 0 ? <Empty>No notifications yet.</Empty> : (
        <ul className="space-y-2">
          {items.map((n) => (
            <li key={n.id}>
              <button onClick={() => open(n)} className={`card w-full text-left text-sm ${n.is_read ? 'opacity-70' : 'border-blue-300 bg-blue-50 font-medium'}`}>
                <div>{!n.is_read && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-blue-600" />}{n.message}</div>
                <div className="text-xs font-normal text-slate-500">{fmt(n.created_at)}{n.app_code ? ` - ${n.app_code}` : ''}</div>
              </button>
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}
