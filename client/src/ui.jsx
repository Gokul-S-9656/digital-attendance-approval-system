import { useState } from 'react';

const BADGES = {
  pending: 'bg-amber-100 text-amber-800', draft: 'bg-slate-200 text-slate-700',
  approved: 'bg-green-100 text-green-800', rejected: 'bg-red-100 text-red-800',
  returned: 'bg-orange-100 text-orange-800', completed: 'bg-emerald-600 text-white',
  waiting: 'bg-slate-100 text-slate-500',
};
const NAMES = { pending: 'Pending', draft: 'Draft', approved: 'Approved', rejected: 'Rejected', returned: 'Returned', completed: 'Completed', waiting: 'Waiting' };

export const Badge = ({ status }) => (
  <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${BADGES[status] || BADGES.draft}`}>{NAMES[status] || status}</span>
);

export const Spinner = ({ text = 'Loading...' }) => <p className="p-6 text-center text-sm text-slate-500">{text}</p>;
export const Empty = ({ children }) => <p className="rounded border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">{children}</p>;
export const ErrorBox = ({ error }) => (error ? <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">{error}</p> : null);
export const FinalBadge = () => <span className="inline-block rounded bg-emerald-600 px-2 py-1 text-xs font-bold text-white">Attendance claimed</span>;

export function Modal({ title, children, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="max-h-[85vh] w-full max-w-2xl overflow-auto rounded-lg bg-white p-5" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between"><h3 className="font-semibold">{title}</h3><button className="text-slate-500" onClick={onClose}>Close</button></div>
        {children}
      </div>
    </div>
  );
}

// Confirm dialog with optional required reason (used for reject).
export function Confirm({ title, message, needReason, confirmText = 'Confirm', danger, onConfirm, onCancel }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async () => {
    if (needReason && !reason.trim()) return setErr('A reason is required');
    setBusy(true); setErr('');
    try { await onConfirm(reason.trim()); } catch (e) { setErr(e.message); setBusy(false); }
  };
  return (
    <Modal title={title} onClose={onCancel}>
      {message && <p className="mb-3 text-sm">{message}</p>}
      {needReason && <textarea className="input mb-3" rows={3} placeholder="Reason (required)" value={reason} onChange={(e) => setReason(e.target.value)} />}
      <ErrorBox error={err} />
      <div className="mt-3 flex justify-end gap-2">
        <button className="btn-light" onClick={onCancel} disabled={busy}>Cancel</button>
        <button className={danger ? 'btn-red' : 'btn-green'} onClick={go} disabled={busy}>{busy ? 'Working...' : confirmText}</button>
      </div>
    </Modal>
  );
}
