// Application detail + actions, generic across letter/blue/yellow.
import { Router } from 'express';
import { db, setSetting } from './db.js';
import { requireRole } from './auth.js';
import { WORKFLOWS } from './workflows.js';
import { httpErr, nowIso, getApp, getUser, kindOfCode, canView, isOwner, stagesOf, rowsOf, participantsOf, historyOf } from './data.js';
import { deadlineInfo, exceptionKey } from './deadline.js';
import { submit, decide, log } from './engine.js';
import { generateSummary, latestSummary } from './ai.js';
import { notify } from './notify.js';

export const apps = Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const SUMMARY_ROLES = ['hod', 'coordinator'];

// Resolve :code to {kind, app} and enforce read permission (404 when not allowed, to avoid leaking existence).
function load(req) {
  const code = String(req.params.code).toUpperCase();
  const kind = kindOfCode(code);
  const app = kind && getApp(kind, code);
  if (!app || !canView(req.user, kind, app)) throw httpErr(404, 'Application not found');
  return { kind, app };
}

export function buildDetail(user, kind, app) {
  const stages = stagesOf(app.code);
  const out = {
    kind, label: WORKFLOWS[kind].label, app,
    student: getUser(app.student_id),
    stages: stages.map((s) => ({ ...s, rows: undefined })),
    history: historyOf(app.code),
    deadline: kind === 'letter' ? null : deadlineInfo(kind, app),
    permissions: { can_edit: false, can_submit: false, can_decide: false, can_grant_exception: false, can_view_summary: SUMMARY_ROLES.includes(user.role) },
  };
  if (kind === 'blue') out.rows = rowsOf(app.id);
  if (kind === 'yellow') { out.participants = participantsOf(app.id); out.period_grid = JSON.parse(app.period_grid || '{}'); }
  if (kind !== 'letter') out.letter = db.prepare('SELECT code, status FROM permission_letters WHERE id=?').get(app.letter_id);
  const owner = isOwner(user, app);
  out.permissions.can_edit = owner && (kind === 'letter' ? app.status === 'draft' : ['draft', 'returned'].includes(app.status));
  out.permissions.can_submit = out.permissions.can_edit;
  const stage = stages[app.current_seq - 1];
  if (app.status === 'pending' && stage?.status === 'pending') {
    out.permissions.can_decide = stage.assignee_id
      ? stage.assignee_id === user.id
      : rowsOf(app.id).some((r) => r.teacher_id === user.id && r.row_status === 'pending');
  }
  if (user.role === 'coordinator' && out.deadline?.blocked) out.permissions.can_grant_exception = true;
  if (out.permissions.can_view_summary) out.summary = latestSummary(app.code); // backend-enforced: never sent to other roles
  if (user.role !== 'student') out.permissions.can_edit = false;
  return out;
}

apps.get('/apps/:code', (req, res) => {
  const { kind, app } = load(req);
  res.json(buildDetail(req.user, kind, app));
});

apps.post('/apps/:code/submit', (req, res) => {
  const { kind, app } = load(req);
  submit(kind, app, req.user); // engine enforces owner + status + deadline
  res.json({ ok: true });
});

apps.post('/apps/:code/decision', (req, res) => {
  const { kind, app } = load(req);
  decide(kind, app, req.user, req.body?.decision, req.body?.reason); // engine enforces assigned reviewer + reason
  res.json({ ok: true });
});

apps.post('/apps/:code/exception', requireRole('coordinator'), (req, res) => {
  const { kind, app } = load(req);
  if (kind === 'letter') throw httpErr(400, 'Permission letters have no deadline');
  const d = deadlineInfo(kind, app);
  if (!d?.blocked) throw httpErr(409, 'No deadline block to override on this application');
  const rec = { by: req.user.name, by_id: req.user.id, at: nowIso(), note: String(req.body?.note || '').trim().slice(0, 300) || null };
  db.transaction(() => {
    setSetting(exceptionKey(app.code), JSON.stringify(rec));
    log(kind, app, { key: 'deadline', label: 'Deadline exception', role: 'Coordinator' }, req.user, 'exception_granted', rec.note, `Deadline was ${d.deadline}`);
    notify([app.student_id], { app_code: app.code, kind: 'exception', message: `${req.user.name} granted a deadline exception for ${app.code}. You can submit now.` });
  })();
  res.json({ ok: true });
});

// AI summary: HOD + Coordinator only. Retry button posts here.
apps.post('/apps/:code/summary', requireRole(...SUMMARY_ROLES), wrap(async (req, res) => {
  const { kind, app } = load(req);
  const hod = stagesOf(app.code).find((s) => s.stage_key === 'hod');
  if (!hod || hod.status === 'waiting') throw httpErr(409, 'A summary is generated once the application reaches the HOD');
  const r = await generateSummary(kind, app.code);
  res.json({ ...r, summary: latestSummary(app.code) });
}));
