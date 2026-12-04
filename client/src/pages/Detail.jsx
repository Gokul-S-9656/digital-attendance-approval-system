import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, fmt } from '../api.js';
import { Badge, Spinner, ErrorBox, Confirm, Modal, FinalBadge } from '../ui.jsx';
import { Timeline, HistoryTable, DeadlineBanner } from '../ui2.jsx';
import Summary from './Summary.jsx';
import DetailBody from './DetailBody.jsx';

export default function Detail() {
  const { code } = useParams();
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [dlg, setDlg] = useState(null); // 'approve' | 'reject' | 'exception'
  const [hist, setHist] = useState(false);
  const load = useCallback(() => api(`/apps/${code}`).then(setD).catch((e) => setErr(e.message)), [code]);
  useEffect(() => { load(); }, [load]);

  if (err) return <div className="space-y-3"><ErrorBox error={err} /><Link to="/" className="btn-light">Back</Link></div>;
  if (!d) return <Spinner />;
  const a = d.app, p = d.permissions;
  const kindLabel = d.kind === 'letter' ? 'Permission letter' : d.label;
  const decide = (decision) => async (reason) => { await api(`/apps/${code}/decision`, { method: 'POST', body: { decision, reason } }); setDlg(null); await load(); };
  const accent = (a.type || d.kind) === 'blue' ? 'border-t-4 border-t-blue-500' : 'border-t-4 border-t-yellow-400';
  const editLink = d.kind === 'letter' ? `/letters/${code}/edit` : `/${d.kind}/${code}/edit`;
  const returnedNote = a.status === 'returned' && d.stages.find((s) => s.status === 'rejected')?.note;

  return (
    <div className="space-y-4">
      <div className={`card ${accent}`}>
        <div className="flex flex-wrap items-center gap-2"><h1 className="text-lg font-bold">{a.code}</h1><Badge status={a.status} />{a.status === 'completed' && <FinalBadge />}</div>
        <p className="text-sm text-slate-600">{kindLabel} - {d.student.name} ({d.student.username}){a.submitted_at ? ` - submitted ${fmt(a.submitted_at)}` : ''}{a.round > 1 ? ` - round ${a.round}` : ''}</p>
        {a.status === 'rejected' && d.kind === 'letter' && <p className="mt-2 rounded bg-red-50 p-2 text-sm text-red-700">This letter was rejected. Check the history for the reason, then write a fresh letter.</p>}
        {returnedNote && <p className="mt-2 rounded bg-orange-50 p-2 text-sm text-orange-800">Returned for correction: {returnedNote}</p>}
        {d.letter && <p className="mt-1 text-xs text-slate-500">Unlocked by permission letter <Link className="underline" to={`/apps/${d.letter.code}`}>{d.letter.code}</Link></p>}
        <div className="mt-3 flex flex-wrap gap-2">
          {p.can_edit && <Link className="btn" to={editLink}>{a.status === 'returned' ? 'Edit & resubmit' : 'Edit / submit'}</Link>}
          {p.can_decide && <><button className="btn-green" onClick={() => setDlg('approve')}>Approve</button><button className="btn-red" onClick={() => setDlg('reject')}>Reject</button></>}
          {p.can_grant_exception && <button className="btn" onClick={() => setDlg('exception')}>Grant deadline exception</button>}
          <button className="btn-light" onClick={() => setHist(true)}>View Approval History</button>
        </div>
      </div>
      {d.deadline && ['draft', 'returned'].includes(a.status) && <DeadlineBanner d={d.deadline} kind={d.kind} />}
      <div className={`grid gap-4 ${p.can_view_summary ? 'lg:grid-cols-2' : ''}`}>
        <div className="space-y-4">
          <div className="card"><h2 className="mb-2 font-semibold">Application</h2><DetailBody d={d} /></div>
          <div className="card"><h2 className="mb-3 font-semibold">Approval timeline</h2>{d.stages.length ? <Timeline stages={d.stages} rows={d.rows} /> : <p className="text-sm text-slate-500">Not submitted yet.</p>}</div>
        </div>
        {p.can_view_summary && <Summary code={code} summary={d.summary} reached={d.stages.some((s) => s.stage_key === 'hod' && s.status !== 'waiting')} onDone={load} />}
      </div>
      {hist && <Modal title={`Approval history - ${a.code}`} onClose={() => setHist(false)}><HistoryTable history={d.history} /></Modal>}
      {dlg === 'approve' && <Confirm title="Approve?" message={`Approve ${a.code}${d.kind === 'blue' ? ' (only your own subject rows)' : ''}?`} confirmText="Approve" onCancel={() => setDlg(null)} onConfirm={decide('approve')} />}
      {dlg === 'reject' && <Confirm title="Reject?" message="The application goes back one stage. The student is notified with your reason." needReason danger confirmText="Reject" onCancel={() => setDlg(null)} onConfirm={decide('reject')} />}
      {dlg === 'exception' && <Confirm title="Grant deadline exception?" message="This is recorded with your name and the time." confirmText="Grant" onCancel={() => setDlg(null)} onConfirm={async () => { await api(`/apps/${code}/exception`, { method: 'POST', body: {} }); setDlg(null); await load(); }} />}
    </div>
  );
}
