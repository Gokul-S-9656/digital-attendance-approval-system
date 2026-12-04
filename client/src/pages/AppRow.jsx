import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Badge, FinalBadge } from '../ui.jsx';

const theme = (it) => (it.type === 'blue' || it.kind === 'blue' ? 'border-l-4 border-l-blue-500' : 'border-l-4 border-l-yellow-400');

function UnlockBtn({ it }) {
  const [err, setErr] = useState('');
  const go = async () => {
    try {
      const r = await api(`/${it.type}`, { method: 'POST', body: { letter_code: it.code } });
      window.location.href = `/${it.type}/${r.code}/edit`;
    } catch (e) { setErr(e.message); }
  };
  return <><button className="btn" onClick={go}>Start {it.type === 'blue' ? 'Blue' : 'Yellow'} Form</button>{err && <span className="text-xs text-red-600">{err}</span>}</>;
}

export default function AppRow({ it, showStudent }) {
  const edit = it.kind === 'letter' ? `/letters/${it.code}/edit` : `/${it.kind}/${it.code}/edit`;
  const editable = it.initiator !== false && (it.status === 'draft' || (it.status === 'returned' && it.kind !== 'letter'));
  return (
    <li className={`card flex flex-wrap items-center gap-2 ${theme(it)}`}>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2"><b>{it.code}</b><Badge status={it.status} />{it.status === 'completed' && <FinalBadge />}</div>
        <div className="truncate text-sm">{it.title} <span className="text-slate-500">- {it.label}</span></div>
        {showStudent && <div className="text-xs text-slate-500">{it.student_name} ({it.student_reg})</div>}
        {it.stage_label && <div className="text-xs text-amber-700">Stage: {it.stage_label}</div>}
        {it.initiator === false && it.deadline !== undefined && <div className="text-xs text-slate-500">You are a participant (view only)</div>}
        {it.deadline?.deadline && ['draft', 'returned'].includes(it.status) && it.initiator !== false && (
          <div className={`text-xs ${it.deadline.blocked ? 'text-red-700' : it.deadline.near ? 'text-amber-700' : 'text-slate-500'}`}>Deadline: {it.deadline.deadline}{it.deadline.blocked ? ' (passed)' : ''}</div>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {it.kind === 'letter' && it.unlocked && (it.form_code
          ? <Link className="btn" to={`/${it.type}/${it.form_code}/edit`}>Open {it.type === 'blue' ? 'Blue' : 'Yellow'} Form</Link>
          : <UnlockBtn it={it} />)}
        {editable && <Link className="btn-light" to={edit}>{it.status === 'returned' ? 'Edit & resubmit' : 'Continue'}</Link>}
        <Link className="btn-light" to={`/apps/${it.code}`}>{showStudent ? 'Review' : 'View'}</Link>
      </div>
    </li>
  );
}
