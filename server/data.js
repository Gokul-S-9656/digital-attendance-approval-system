import { db } from './db.js';
import { WORKFLOWS, KIND_BY_PREFIX } from './workflows.js';
import { deadlineInfo } from './deadline.js';

export const httpErr = (status, message) => Object.assign(new Error(message), { status });
export const nowIso = () => new Date().toISOString();
export const kindOfCode = (code) => KIND_BY_PREFIX[String(code).split('-')[0]] || null;
export const getApp = (kind, code) => db.prepare(`SELECT * FROM ${WORKFLOWS[kind].table} WHERE code=?`).get(code);
export const getUser = (id) => db.prepare('SELECT id, username, name, role, title FROM users WHERE id=?').get(id);
export const userByUsername = (u) => db.prepare('SELECT id, username, name, role, title FROM users WHERE username=?').get(u);

export const stagesOf = (code) =>
  db.prepare(
    `SELECT s.*, u.name AS assignee_name FROM approval_stages s
     LEFT JOIN users u ON u.id = s.assignee_id WHERE s.app_code=? ORDER BY s.seq`
  ).all(code);

export const rowsOf = (formId) =>
  db.prepare(
    `SELECT r.*, u.name AS teacher_name FROM blue_form_rows r
     JOIN users u ON u.id = r.teacher_id WHERE r.blue_form_id=? ORDER BY r.id`
  ).all(formId);

export const participantsOf = (formId) =>
  db.prepare(
    `SELECT u.id, u.name, u.username FROM yellow_participants p
     JOIN users u ON u.id = p.student_id WHERE p.yellow_form_id=? ORDER BY p.id`
  ).all(formId);

export const historyOf = (code) =>
  db.prepare('SELECT * FROM approval_history WHERE app_code=? ORDER BY id').all(code);

export function nextCode(kind) {
  const c = WORKFLOWS[kind];
  const n = db.prepare(`SELECT COALESCE(MAX(id),0)+1 AS n FROM ${c.table}`).get().n;
  return `${c.prefix}-${String(n).padStart(4, '0')}`;
}

// Student(s) who must hear about an application: the initiator + all Yellow participants.
export function studentRecipients(kind, app) {
  const ids = [app.student_id];
  if (kind === 'yellow') ids.push(...participantsOf(app.id).map((p) => p.id));
  return ids;
}

export function isParticipant(formId, userId) {
  return !!db.prepare('SELECT 1 FROM yellow_participants WHERE yellow_form_id=? AND student_id=?').get(formId, userId);
}

// Central read-permission check, enforced by every route that returns an application.
export function canView(user, kind, app) {
  if (user.role === 'student') {
    return app.student_id === user.id || (kind === 'yellow' && isParticipant(app.id, user.id));
  }
  if (!app.submitted_at) {
    // Never-submitted drafts are private, except the Coordinator may open a deadline-blocked form to grant an exception.
    return user.role === 'coordinator' && kind !== 'letter' && deadlineInfo(kind, app)?.blocked === true;
  }
  if (user.role === 'hod' || user.role === 'coordinator') return true;
  if (db.prepare('SELECT 1 FROM approval_stages WHERE app_code=? AND assignee_id=?').get(app.code, user.id)) return true;
  if (kind === 'blue') {
    return !!db.prepare('SELECT 1 FROM blue_form_rows WHERE blue_form_id=? AND teacher_id=?').get(app.id, user.id);
  }
  return false;
}

export const isOwner = (user, app) => user.role === 'student' && app.student_id === user.id;
