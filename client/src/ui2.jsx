import { fmt } from './api.js';
import { Badge, Empty } from './ui.jsx';

const ICON = { approved: '✓', pending: '●', rejected: '✕', waiting: '○', returned: '↩' };
const DOT = { approved: 'bg-green-600 text-white', pending: 'bg-amber-500 text-white', rejected: 'bg-red-600 text-white' };

export function Timeline({ stages, rows }) {
  return (
    <ol className="space-y-3">
      {stages.map((s) => (
        <li key={s.seq} className="flex gap-3">
          <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${DOT[s.status] || 'bg-slate-200 text-slate-500'}`}>{ICON[s.status]}</span>
          <div className="min-w-0 flex-1 text-sm">
            <div className="flex flex-wrap items-center gap-2"><b>{s.seq}. {s.label}</b><Badge status={s.status} /></div>
            <div className="text-xs text-slate-500">{s.assignee_name || 'Each subject teacher approves their own rows'}{s.acted_at ? ` - ${fmt(s.acted_at)}` : ''}</div>
            {s.note && <div className="mt-1 text-xs text-orange-700">{s.note}</div>}
            {!s.assignee_id && rows && (
              <ul className="mt-1 space-y-0.5 text-xs">
                {rows.map((r) => <li key={r.id}>{r.subject} ({r.period}) - {r.teacher_name} <Badge status={r.row_status} /></li>)}
              </ul>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function HistoryTable({ history }) {
  if (!history.length) return <Empty>No history yet.</Empty>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead><tr className="border-b text-slate-500"><th className="p-2">When</th><th className="p-2">Reviewer</th><th className="p-2">Role / stage</th><th className="p-2">Decision</th><th className="p-2">Round</th><th className="p-2">Reason / detail</th></tr></thead>
        <tbody>
          {history.map((h) => (
            <tr key={h.id} className="border-b align-top">
              <td className="p-2 whitespace-nowrap">{fmt(h.created_at)}</td>
              <td className="p-2">{h.reviewer_name}</td>
              <td className="p-2">{h.role_label}<div className="text-slate-500">{h.stage_label}</div></td>
              <td className="p-2 font-semibold">{h.decision.replace('_', ' ')}</td>
              <td className="p-2">{h.round}{h.decision === 'resubmitted' ? ' (resubmission)' : ''}</td>
              <td className="p-2">{h.reason}{h.detail && <div className="text-slate-500">{h.detail}</div>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DeadlineBanner({ d, kind }) {
  if (!d) return null;
  if (!d.anchor) return <p className="rounded bg-slate-100 p-2 text-xs text-slate-600">Deadline: {d.days_allowed} days after the {kind === 'blue' ? 'resumption' : 'end'} date (enter that date to see it).</p>;
  const cls = d.blocked ? 'bg-red-50 text-red-700 border-red-300' : d.near ? 'bg-amber-50 text-amber-800 border-amber-300' : 'bg-slate-50 text-slate-600 border-slate-200';
  return (
    <p className={`rounded border p-2 text-xs ${cls}`}>
      Submit by <b>{d.deadline}</b> ({d.days_allowed} days after the {d.anchor_label}).{' '}
      {d.blocked ? 'The deadline has passed - the Coordinator must grant an exception.' : d.overdue ? 'Deadline passed, but an exception was granted.' : d.near ? `Warning: only ${d.days_left} day(s) left!` : `${d.days_left} day(s) left.`}
      {d.exception && <span> Exception granted by {d.exception.by} on {fmt(d.exception.at)}.</span>}
    </p>
  );
}
