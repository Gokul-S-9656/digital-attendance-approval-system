import { useEffect, useState } from 'react';
import { api } from '../api.js';

export const PERIODS = ['M1', 'M2', 'P1', 'P2', 'P3', 'P4', 'P5', 'P6'];

export function dateRange(a, b) {
  if (!a || !b || b < a) return [];
  const out = [];
  for (let t = Date.parse(a); t <= Date.parse(b) && out.length < 31; t += 86400000) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

// Searchable (name or register number), unlimited, dynamically added.
export function Picker({ onAdd, taken }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState([]);
  useEffect(() => {
    const t = setTimeout(() => { api(`/people/students?q=${encodeURIComponent(q)}`).then(setRes).catch(() => setRes([])); }, 200);
    return () => clearTimeout(t);
  }, [q]);
  const avail = res.filter((s) => !taken.includes(s.id));
  return (
    <div>
      <input className="input" placeholder="Search students by name or register number" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="mt-1 max-h-40 overflow-auto rounded border bg-white text-sm">
        {avail.map((s) => (
          <li key={s.id}><button type="button" className="w-full p-2 text-left hover:bg-yellow-50" onClick={() => { onAdd(s); setQ(''); }}>+ {s.name} ({s.username})</button></li>
        ))}
        {avail.length === 0 && <li className="p-2 text-slate-500">No more matches</li>}
      </ul>
    </div>
  );
}

export function PeriodGrid({ days, grid, toggle }) {
  if (days.length === 0) return <p className="text-sm text-slate-500">Choose start and end dates to pick periods.</p>;
  return (
    <div className="mt-2 overflow-x-auto">
      <table className="text-sm">
        <thead><tr><th className="p-1 text-left">Date</th>{PERIODS.map((p) => <th key={p} className="p-1">{p}</th>)}</tr></thead>
        <tbody>{days.map((day) => (
          <tr key={day}><td className="whitespace-nowrap p-1">{day}</td>
            {PERIODS.map((p) => <td key={p} className="p-1 text-center"><input type="checkbox" checked={(grid[day] || []).includes(p)} onChange={() => toggle(day, p)} /></td>)}</tr>
        ))}</tbody>
      </table>
    </div>
  );
}
