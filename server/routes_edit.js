// Editing Blue / Yellow forms (student-only, owner-only, draft or returned).
import { Router } from 'express';
import { db } from './db.js';
import { requireRole } from './auth.js';
import { PERIODS } from './workflows.js';
import { httpErr, nowIso, participantsOf } from './data.js';
import { isDate, diffDays } from './deadline.js';
import { str, ownedEditable } from './routes_forms.js';

export const edits = Router();
const student = requireRole('student');

edits.put('/blue/:code', student, (req, res) => {
  const app = ownedEditable(req, 'blue', ['draft', 'returned']);
  const b = req.body || {};
  const absence = str(b.absence_date, 10), resume = str(b.resumption_date, 10);
  if (absence && !isDate(absence)) throw httpErr(400, 'Invalid date of absence');
  if (resume && !isDate(resume)) throw httpErr(400, 'Invalid date of resumption');
  if (absence && resume && diffDays(resume, absence) < 1) throw httpErr(400, 'Date of resumption must be after the date of absence');
  const total = absence && resume ? diffDays(resume, absence) : 0; // auto-calculated server-side
  const rows = Array.isArray(b.rows) ? b.rows : [];
  const teachers = new Set(db.prepare("SELECT id FROM users WHERE role='faculty'").all().map((t) => t.id));
  for (const r of rows) {
    if (!str(r.subject) || !str(r.period)) throw httpErr(400, 'Each row needs a subject and period');
    if (!teachers.has(Number(r.teacher_id))) throw httpErr(400, 'Pick a valid subject teacher for every row');
  }
  db.transaction(() => {
    db.prepare('UPDATE blue_forms SET programme=?, reason=?, absence_date=?, resumption_date=?, total_days=?, updated_at=? WHERE id=?')
      .run(str(b.programme, 200), str(b.reason), absence, resume, total, nowIso(), app.id);
    db.prepare('DELETE FROM blue_form_rows WHERE blue_form_id=?').run(app.id);
    const ins = db.prepare("INSERT INTO blue_form_rows (blue_form_id, subject, teacher_id, period, row_status) VALUES (?,?,?,?,'pending')");
    for (const r of rows) ins.run(app.id, str(r.subject, 120), Number(r.teacher_id), str(r.period, 60));
  })();
  res.json({ ok: true, total_days: total });
});

edits.put('/yellow/:code', student, (req, res) => {
  const app = ownedEditable(req, 'yellow', ['draft', 'returned']);
  const b = req.body || {};
  const start = str(b.start_date, 10), end = str(b.end_date, 10);
  if (start && !isDate(start)) throw httpErr(400, 'Invalid start date');
  if (end && !isDate(end)) throw httpErr(400, 'Invalid end date');
  if (start && end && diffDays(end, start) < 0) throw httpErr(400, 'End date cannot be before the start date');
  const grid = {};
  for (const [d, ps] of Object.entries(b.period_grid || {})) {
    if (!isDate(d)) throw httpErr(400, 'Invalid date in period grid');
    if (start && end && (d < start || d > end)) throw httpErr(400, 'Period grid dates must be within the event dates');
    const clean = PERIODS.filter((p) => Array.isArray(ps) && ps.includes(p));
    if (clean.length) grid[d] = clean;
  }
  const ids = new Set((Array.isArray(b.participant_ids) ? b.participant_ids : []).map(Number));
  ids.add(app.student_id); // the initiator is always a participant
  const valid = db.prepare("SELECT id FROM users WHERE role='student'").all().map((u) => u.id);
  for (const id of ids) if (!valid.includes(id)) throw httpErr(400, 'Participants must be students');
  db.transaction(() => {
    db.prepare('UPDATE yellow_forms SET activity_type=?, event_name=?, start_date=?, end_date=?, programme=?, period_grid=?, updated_at=? WHERE id=?')
      .run(str(b.activity_type, 100), str(b.event_name, 200), start, end, str(b.programme, 200), JSON.stringify(grid), nowIso(), app.id);
    db.prepare('DELETE FROM yellow_participants WHERE yellow_form_id=?').run(app.id);
    const ins = db.prepare('INSERT INTO yellow_participants (yellow_form_id, student_id) VALUES (?,?)');
    for (const id of ids) ins.run(app.id, id);
  })();
  res.json({ ok: true, participants: participantsOf(app.id) });
});
