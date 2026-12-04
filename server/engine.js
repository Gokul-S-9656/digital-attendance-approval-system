// Generic approval engine. Driven entirely by WORKFLOWS config - no per-form copy/paste.
import { db } from './db.js';
import { WORKFLOWS } from './workflows.js';
import { notify } from './notify.js';
import { deadlineInfo } from './deadline.js';
import { httpErr, nowIso, stagesOf, rowsOf, studentRecipients, userByUsername } from './data.js';
import { generateSummary } from './ai.js';

const upd = (kind, id, set, ...vals) =>
  db.prepare(`UPDATE ${WORKFLOWS[kind].table} SET ${set}, updated_at=? WHERE id=?`).run(...vals, nowIso(), id);

export function log(kind, app, { key, label, role }, user, decision, reason = null, detail = null) {
  db.prepare(
    `INSERT INTO approval_history (app_code, app_kind, round, stage_key, stage_label, reviewer_id, reviewer_name, role_label, decision, reason, detail, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`
  ).run(app.code, kind, app.round, key, label, user.id, user.name, role, decision, reason, detail, nowIso());
}

const stageOf = (s) => ({ key: s.stage_key, label: s.label, role: s.role_label });
const setStage = (code, seq, status, note = null) =>
  db.prepare('UPDATE approval_stages SET status=?, note=?, acted_at=? WHERE app_code=? AND seq=?')
    .run(status, note, status === 'approved' || status === 'rejected' ? nowIso() : null, code, seq);

function stageAssignees(kind, app, stage) {
  if (stage.assignee_id) return [stage.assignee_id];
  return [...new Set(rowsOf(app.id).filter((r) => r.row_status === 'pending').map((r) => r.teacher_id))];
}

function alertStage(kind, app, stage) {
  notify(stageAssignees(kind, app, stage), {
    app_code: app.code, kind: 'action',
    message: `${app.code} is awaiting your action: ${stage.label}`,
  });
}

export function submit(kind, app, user) {
  const c = WORKFLOWS[kind];
  if (app.student_id !== user.id) throw httpErr(403, 'Only the student who created this can submit it');
  const allowed = kind === 'letter' ? ['draft'] : ['draft', 'returned'];
  if (!allowed.includes(app.status)) throw httpErr(409, `Cannot submit: this is already ${app.status}`);
  if (c.deadline) {
    const d = deadlineInfo(kind, app);
    if (!d.anchor) throw httpErr(400, `Enter the ${c.deadline.field === 'end_date' ? 'end date' : 'resumption date'} before submitting`);
    if (d.blocked) throw httpErr(403, `Submission deadline (${d.deadline}) has passed. Ask the Coordinator to grant an exception.`);
  }
  db.transaction(() => {
    const resub = app.round > 0;
    const round = app.round + 1;
    const fresh = { ...app, round };
    upd(kind, app.id, "status='pending', current_seq=1, round=?, submitted_at=COALESCE(submitted_at, ?)", round, nowIso());
    // create (first time) or reset the ordered stages for this application
    const have = db.prepare('SELECT COUNT(*) AS n FROM approval_stages WHERE app_code=?').get(app.code).n;
    if (!have) {
      const ins = db.prepare(
        `INSERT INTO approval_stages (app_code, app_kind, seq, stage_key, label, role_label, assignee_id, status) VALUES (?,?,?,?,?,?,?,'waiting')`
      );
      c.stages.forEach((s, i) => ins.run(app.code, kind, i + 1, s.key, s.label, s.role, s.assignee === '*rows' ? null : userByUsername(s.assignee).id));
    } else {
      db.prepare("UPDATE approval_stages SET status='waiting', note=NULL, acted_at=NULL WHERE app_code=?").run(app.code);
    }
    if (kind === 'blue') db.prepare("UPDATE blue_form_rows SET row_status='pending' WHERE blue_form_id=?").run(app.id);
    setStage(app.code, 1, 'pending');
    log(kind, fresh, { key: 'student', label: 'Submitted by student', role: 'Student' }, user, resub ? 'resubmitted' : 'submitted');
    notify(studentRecipients(kind, app), { app_code: app.code, kind: 'submitted', message: `${app.code} was ${resub ? 're' : ''}submitted by ${user.name}` });
    alertStage(kind, fresh, stagesOf(app.code)[0]);
  })();
}

function advance(kind, app) {
  const c = WORKFLOWS[kind];
  const stages = stagesOf(app.code);
  const next = app.current_seq + 1;
  if (next > stages.length) {
    upd(kind, app.id, 'status=?, completed_at=?', c.finalStatus, nowIso());
    const msg = kind === 'letter'
      ? `${app.code} was approved by the HOD. Your ${app.type === 'blue' ? 'Blue' : 'Yellow'} Form is now unlocked.`
      : `${app.code} is fully approved. Attendance claimed.`;
    notify(studentRecipients(kind, app), { app_code: app.code, kind: 'final', message: msg });
    return;
  }
  upd(kind, app.id, 'current_seq=?', next);
  setStage(app.code, next, 'pending');
  const st = stages[next - 1];
  notify(studentRecipients(kind, app), { app_code: app.code, kind: 'stage', message: `${app.code} moved to: ${st.label}` });
  alertStage(kind, app, st);
  if (st.stage_key === 'hod') setImmediate(() => generateSummary(kind, app.code).catch(() => {})); // AI is best-effort
}

export function decide(kind, app, user, decision, reason) {
  const c = WORKFLOWS[kind];
  if (!['approve', 'reject'].includes(decision)) throw httpErr(400, 'Decision must be approve or reject');
  if (app.status !== 'pending') throw httpErr(409, 'This application is not awaiting review');
  const stages = stagesOf(app.code);
  const stage = stages[app.current_seq - 1];
  if (!stage || stage.status !== 'pending') throw httpErr(409, 'No active stage');
  const perRow = stage.assignee_id === null;
  const mine = perRow ? rowsOf(app.id).filter((r) => r.teacher_id === user.id && r.row_status === 'pending') : [];
  if (perRow ? !mine.length : stage.assignee_id !== user.id) throw httpErr(403, 'You are not the assigned reviewer for the current stage');
  reason = String(reason || '').trim();
  if (decision === 'reject' && !reason) throw httpErr(400, 'A reason is required to reject');
  const detail = perRow ? 'Rows: ' + mine.map((r) => `${r.subject} (${r.period})`).join(', ') : null;
  const setRows = (status) => {
    const ids = mine.map((r) => r.id);
    db.prepare(`UPDATE blue_form_rows SET row_status=? WHERE id IN (${ids.map(() => '?').join(',')})`).run(status, ...ids);
  };

  db.transaction(() => {
    log(kind, app, stageOf(stage), user, decision === 'approve' ? 'approved' : 'rejected', reason || null, detail);
    if (decision === 'approve') {
      notify(studentRecipients(kind, app), { app_code: app.code, kind: 'approve', message: `${user.name} approved ${app.code} (${stage.label})` });
      if (perRow) {
        setRows('approved');
        if (rowsOf(app.id).some((r) => r.row_status !== 'approved')) return; // wait for the other subject teachers
      }
      setStage(app.code, stage.seq, 'approved');
      advance(kind, app);
      return;
    }
    // ---- rejection ----
    notify(studentRecipients(kind, app), { app_code: app.code, kind: 'reject', message: `${user.name} rejected ${app.code} at "${stage.label}": ${reason}` });
    if (perRow) setRows('rejected');
    if (stage.seq === 1) {
      // first stage: back to the student
      setStage(app.code, 1, 'rejected', reason);
      upd(kind, app.id, c.firstReject === 'close' ? "status='rejected'" : "status='returned'");
      notify([app.student_id], { app_code: app.code, kind: 'returned', message: c.firstReject === 'close'
        ? `${app.code} was rejected. Please write and submit a fresh letter.` : `${app.code} was returned for correction. Edit and resubmit.` });
      return;
    }
    // later stage: back one stage
    const prev = stages[stage.seq - 2];
    setStage(app.code, stage.seq, 'waiting');
    setStage(app.code, prev.seq, 'pending', `Returned from "${stage.label}": ${reason}`);
    if (prev.assignee_id === null) db.prepare("UPDATE blue_form_rows SET row_status='pending' WHERE blue_form_id=?").run(app.id);
    upd(kind, app.id, 'current_seq=?', prev.seq);
    notify(studentRecipients(kind, app), { app_code: app.code, kind: 'stage', message: `${app.code} was returned to: ${prev.label}` });
    alertStage(kind, app, prev);
  })();
}
