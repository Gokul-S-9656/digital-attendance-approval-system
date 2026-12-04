// Permission letters + unlocking forms. Student-only, owner-only.
import { Router } from 'express';
import { db } from './db.js';
import { requireRole } from './auth.js';
import { httpErr, nowIso, getApp, nextCode } from './data.js';
import { generateLetter } from './ai.js';

export const forms = Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const student = requireRole('student');
export const str = (v, max = 2000) => String(v ?? '').trim().slice(0, max);

export function ownedEditable(req, kind, okStatuses) {
  const app = getApp(kind, String(req.params.code).toUpperCase());
  if (!app || app.student_id !== req.user.id) throw httpErr(404, 'Not found');
  if (!okStatuses.includes(app.status)) throw httpErr(409, `This is ${app.status} and can no longer be edited`);
  return app;
}

forms.post('/letters/generate', student, wrap(async (req, res) => {
  const { type } = req.body || {};
  const description = str(req.body?.description);
  if (!['blue', 'yellow'].includes(type)) throw httpErr(400, 'Type must be blue or yellow');
  if (description.length < 10) throw httpErr(400, 'Please describe your situation in a sentence or two');
  try {
    const r = await generateLetter({ student: req.user, type, description });
    res.json({ letter_text: r.text, source: r.source });
  } catch (e) {
    console.warn('[ai] letter generation failed -', e?.message);
    res.status(502).json({ error: `AI letter generation is unavailable right now (${String(e?.message || e).slice(0, 160)}). You can type the letter yourself and still submit.` });
  }
}));

forms.post('/letters', student, (req, res) => {
  const { type } = req.body || {};
  if (!['blue', 'yellow'].includes(type)) throw httpErr(400, 'Type must be blue or yellow');
  const code = nextCode('letter');
  const ts = nowIso();
  db.prepare(`INSERT INTO permission_letters (code,type,student_id,description,letter_text,status,created_at,updated_at) VALUES (?,?,?,?,?,'draft',?,?)`)
    .run(code, type, req.user.id, str(req.body.description), str(req.body.letter_text, 8000), ts, ts);
  res.status(201).json({ code });
});

forms.put('/letters/:code', student, (req, res) => {
  const app = ownedEditable(req, 'letter', ['draft']);
  db.prepare('UPDATE permission_letters SET description=?, letter_text=?, updated_at=? WHERE id=?')
    .run(str(req.body?.description), str(req.body?.letter_text, 8000), nowIso(), app.id);
  res.json({ ok: true });
});

// Create the form ONLY from a HOD-approved letter of the matching type.
function createFromLetter(kind) {
  return (req, res) => {
    const letter = getApp('letter', String(req.body?.letter_code || '').toUpperCase());
    if (!letter || letter.student_id !== req.user.id) throw httpErr(404, 'Permission letter not found');
    if (letter.type !== kind) throw httpErr(403, `This is a ${letter.type} letter - it cannot unlock the ${kind} form`);
    if (letter.status !== 'approved') throw httpErr(403, 'The form is locked until the HOD approves the matching permission letter');
    const table = kind === 'blue' ? 'blue_forms' : 'yellow_forms';
    const used = db.prepare(`SELECT code FROM ${table} WHERE letter_id=?`).get(letter.id);
    if (used) return res.json({ code: used.code });
    const code = nextCode(kind);
    const ts = nowIso();
    db.transaction(() => {
      if (kind === 'blue') {
        db.prepare(`INSERT INTO blue_forms (code,student_id,letter_id,student_name,register_number,status,created_at,updated_at) VALUES (?,?,?,?,?,'draft',?,?)`)
          .run(code, req.user.id, letter.id, req.user.name, req.user.username, ts, ts);
      } else {
        const r = db.prepare(`INSERT INTO yellow_forms (code,student_id,letter_id,status,created_at,updated_at) VALUES (?,?,?,'draft',?,?)`)
          .run(code, req.user.id, letter.id, ts, ts);
        db.prepare('INSERT INTO yellow_participants (yellow_form_id, student_id) VALUES (?,?)').run(r.lastInsertRowid, req.user.id);
      }
    })();
    res.status(201).json({ code });
  };
}
forms.post('/blue', student, createFromLetter('blue'));
forms.post('/yellow', student, createFromLetter('yellow'));
