import { Badge } from '../ui.jsx';

const Field = ({ k, v }) => <div><span className="label">{k}</span><div className="text-sm">{v || <i className="text-slate-400">not provided</i>}</div></div>;

export default function DetailBody({ d }) {
  const a = d.app;
  if (d.kind === 'letter') return <div className="space-y-3"><Field k="Type" v={`${a.type === 'blue' ? 'Blue (Medical Leave)' : 'Yellow (Co-curricular)'} permission letter`} /><div><span className="label">Letter</span><pre className="whitespace-pre-wrap rounded bg-slate-50 p-3 font-serif text-sm">{a.letter_text}</pre></div></div>;
  if (d.kind === 'blue') return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2"><Field k="Student" v={`${a.student_name} (${a.register_number})`} /><Field k="Class / programme" v={a.programme} /><Field k="Date of absence" v={a.absence_date} /><Field k="Date of resumption" v={a.resumption_date} /><Field k="Total days" v={String(a.total_days)} /><Field k="Medical reason" v={a.reason} /></div>
      <table className="w-full text-left text-sm"><thead><tr className="border-b text-xs text-slate-500"><th className="p-1">Subject</th><th>Teacher</th><th>Period</th><th>Status</th></tr></thead>
        <tbody>{d.rows.map((r) => <tr key={r.id} className="border-b"><td className="p-1">{r.subject}</td><td>{r.teacher_name}</td><td>{r.period}</td><td><Badge status={r.row_status} /></td></tr>)}</tbody></table>
    </div>
  );
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2"><Field k="Activity type" v={a.activity_type} /><Field k="Event" v={a.event_name} /><Field k="Start date" v={a.start_date} /><Field k="End date" v={a.end_date} /><Field k="Class / programme" v={a.programme} /></div>
      <div><span className="label">Participants ({d.participants.length})</span><div className="text-sm">{d.participants.map((p) => `${p.name} (${p.username})`).join(', ')}</div></div>
      <div><span className="label">Periods</span>{Object.keys(d.period_grid).length === 0 ? <i className="text-sm text-slate-400">none selected</i> : <ul className="text-sm">{Object.entries(d.period_grid).map(([day, ps]) => <li key={day}>{day}: {ps.join(', ')}</li>)}</ul>}</div>
    </div>
  );
}
