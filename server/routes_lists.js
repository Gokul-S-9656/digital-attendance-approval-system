// Dashboards (student + inbox).
import { Router } from 'express';
import { db } from './db.js';
import { requireRole } from './auth.js';
import { WORKFLOWS } from './workflows.js';
import { stagesOf } from './data.js';
import { deadlineInfo, todayStr } from './deadline.js';
import { notify } from './notify.js';
import { misc } from './routes_misc.js';

export const lists = Router();
lists.use(misc);
export const KINDS = ['letter', 'blue', 'yellow'];

export const brief = (kind, a) => ({
  kind, code: a.code, status: a.status, label: WORKFLOWS[kind].label, student_id: a.student_id,
  title: kind === 'letter' ? `${a.type === 'blue' ? 'Blue' : 'Yellow'} permission letter` : kind === 'blue' ? (a.reason || 'Medical leave') : (a.event_name || 'Co-curricular activity'),
  type: a.type || kind, updated_at: a.updated_at, current_seq: a.current_seq,
});
export const withStage = (kind, a) => {
  const b = brief(kind, a);
  const st = stagesOf(a.code)[a.current_seq - 1];
  b.stage_label = a.status === 'pending' && st ? st.label : null;
  return b;
};

// Student dashboard: own apps + Yellow forms the student participates in (view-only).
lists.get('/dashboard/student', requireRole('student'), (req, res) => {
  const u = req.user.id;
  const letters = db.prepare('SELECT * FROM permission_letters WHERE student_id=? ORDER BY id DESC').all(u);
  const blue = db.prepare('SELECT * FROM blue_forms WHERE student_id=? ORDER BY id DESC').all(u);
  const yellow = db.prepare('SELECT y.* FROM yellow_forms y WHERE y.student_id=? OR y.id IN (SELECT yellow_form_id FROM yellow_participants WHERE student_id=?) ORDER BY y.id DESC').all(u, u);
  const items = [];
  const warnings = [];
  for (const l of letters) {
    const form = db.prepare(`SELECT code FROM ${l.type === 'blue' ? 'blue_forms' : 'yellow_forms'} WHERE letter_id=?`).get(l.id);
    items.push({ ...withStage('letter', l), unlocked: l.status === 'approved', form_code: form?.code || null });
  }
  for (const f of blue) items.push({ ...withStage('blue', f), initiator: true, deadline: deadlineInfo('blue', f) });
  for (const f of yellow) items.push({ ...withStage('yellow', f), initiator: f.student_id === u, deadline: deadlineInfo('yellow', f) });
  // Deadline-approaching notifications: computed on dashboard load (no cron), once per application per message.
  for (const it of items) {
    const d = it.deadline;
    if (!d || !d.near || !it.initiator || !['draft', 'returned'].includes(it.status)) continue;
    warnings.push({ code: it.code, deadline: d.deadline, days_left: d.days_left });
    const msg = `Deadline approaching for ${it.code}: submit by ${d.deadline} (${d.days_left} day(s) left)`;
    const dup = db.prepare("SELECT 1 FROM notifications WHERE user_id=? AND app_code=? AND kind='deadline' AND message=?").get(u, it.code, msg);
    if (!dup) notify([u], { app_code: it.code, kind: 'deadline', message: msg });
  }
  res.json({ items, warnings, today: todayStr() });
});

// Inbox for faculty / HOD / coordinator: only items awaiting THEIR action.
lists.get('/dashboard/inbox', requireRole('faculty', 'hod', 'coordinator'), (req, res) => {
  const u = req.user.id;
  const out = [];
  for (const kind of KINDS) {
    const t = WORKFLOWS[kind].table;
    const rowCheck = kind === 'blue'
      ? "OR (s.assignee_id IS NULL AND EXISTS (SELECT 1 FROM blue_form_rows r WHERE r.blue_form_id=a.id AND r.teacher_id=? AND r.row_status='pending'))"
      : '';
    const rows = db.prepare(`
      SELECT a.*, su.name AS student_name, su.username AS student_reg FROM ${t} a
      JOIN users su ON su.id = a.student_id
      JOIN approval_stages s ON s.app_code = a.code AND s.seq = a.current_seq
      WHERE a.status='pending' AND s.status='pending' AND (s.assignee_id = ? ${rowCheck})
      ORDER BY a.updated_at`).all(...(kind === 'blue' ? [u, u] : [u]));
    for (const a of rows) out.push({ ...withStage(kind, a), student_name: a.student_name, student_reg: a.student_reg });
  }
  res.json({ items: out });
});
