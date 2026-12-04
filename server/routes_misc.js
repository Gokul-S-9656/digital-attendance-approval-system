// People pickers, notifications, coordinator overview.
import { Router } from 'express';
import { db } from './db.js';
import { requireRole } from './auth.js';
import { WORKFLOWS } from './workflows.js';
import { deadlineInfo } from './deadline.js';
import { stagesOf } from './data.js';

export const misc = Router();
const KINDS = ['letter', 'blue', 'yellow'];

const title = (kind, a) =>
  kind === 'letter' ? `${a.type === 'blue' ? 'Blue' : 'Yellow'} permission letter` : kind === 'blue' ? (a.reason || 'Medical leave') : (a.event_name || 'Co-curricular activity');

misc.get('/people/teachers', requireRole('student'), (req, res) => {
  res.json(db.prepare("SELECT id, name, username, title, is_demo FROM users WHERE role='faculty' ORDER BY is_demo, name").all());
});
misc.get('/people/students', requireRole('student'), (req, res) => {
  const q = `%${String(req.query.q || '').trim()}%`;
  res.json(db.prepare("SELECT id, name, username FROM users WHERE role='student' AND (name LIKE ? OR username LIKE ?) ORDER BY name LIMIT 20").all(q, q));
});

// Notifications are always scoped to the logged-in user.
misc.get('/notifications', (req, res) => {
  res.json({
    items: db.prepare('SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 100').all(req.user.id),
    unread: db.prepare('SELECT COUNT(*) AS n FROM notifications WHERE user_id=? AND is_read=0').get(req.user.id).n,
  });
});
misc.get('/notifications/unread-count', (req, res) => {
  res.json({ unread: db.prepare('SELECT COUNT(*) AS n FROM notifications WHERE user_id=? AND is_read=0').get(req.user.id).n });
});
misc.post('/notifications/read-all', (req, res) => {
  db.prepare('UPDATE notifications SET is_read=1 WHERE user_id=?').run(req.user.id);
  res.json({ ok: true });
});
misc.post('/notifications/:id/read', (req, res) => {
  db.prepare('UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?').run(Number(req.params.id), req.user.id);
  res.json({ ok: true });
});

// Coordinator overview: counts by type + all submitted applications + deadline-blocked drafts.
misc.get('/overview', requireRole('coordinator'), (req, res) => {
  const bucket = (s) => (s === 'pending' ? 'pending' : ['completed', 'approved'].includes(s) ? 'approved' : ['rejected', 'returned'].includes(s) ? 'rejected' : null);
  const counts = {};
  const all = [];
  const blocked = [];
  for (const kind of KINDS) {
    counts[kind] = { pending: 0, approved: 0, rejected: 0 };
    const t = WORKFLOWS[kind].table;
    const rows = db.prepare(`SELECT a.*, su.name AS student_name, su.username AS student_reg FROM ${t} a JOIN users su ON su.id=a.student_id ORDER BY a.id DESC`).all();
    for (const a of rows) {
      const base = { kind, code: a.code, status: a.status, label: WORKFLOWS[kind].label, title: title(kind, a), student_name: a.student_name, student_reg: a.student_reg, updated_at: a.updated_at };
      if (a.submitted_at) {
        const b = bucket(a.status);
        if (b) counts[kind][b]++;
        const st = stagesOf(a.code)[a.current_seq - 1];
        all.push({ ...base, stage_label: a.status === 'pending' && st ? st.label : null });
      } else if (kind !== 'letter' && ['draft', 'returned'].includes(a.status)) {
        const d = deadlineInfo(kind, a);
        if (d?.blocked) blocked.push({ ...base, deadline: d.deadline });
      }
    }
  }
  res.json({ counts, all, blocked });
});
