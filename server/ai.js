// All Anthropic calls live here (backend only). The API key never reaches the browser.
import 'dotenv/config';
import Anthropic from '@anthropic-ai/sdk';
import { db } from './db.js';
import { WORKFLOWS } from './workflows.js';
import { getApp, getUser, rowsOf, participantsOf, historyOf, nowIso } from './data.js';
import { deadlineInfo } from './deadline.js';
import { templateLetter, ruleSummary } from './fallback.js';

let client = null;
const getClient = () => {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key || key.startsWith('your-')) throw new Error('ANTHROPIC_API_KEY is not set in .env');
  return (client ??= new Anthropic({ apiKey: key, maxRetries: 0, timeout: 20000 }));
};

async function ask(model, system, user, maxTokens) {
  if (!model) throw new Error('Model name missing in .env (MODEL_SONNET / MODEL_HAIKU)');
  const res = await getClient().messages.create({
    model, max_tokens: maxTokens, system, messages: [{ role: 'user', content: user }],
  });
  const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
  if (!text) throw new Error('The AI returned an empty response');
  return text;
}

export async function generateLetter({ student, type, description }) {
  const form = type === 'blue' ? 'Medical Leave (Blue Form)' : 'Co-curricular / Extra-curricular activity (Yellow Form)';
  const system = [
    'You write short, formal permission letters for students of CHRIST (Deemed to be University), Bengaluru.',
    'STRICT RULES: use ONLY facts the student provided. NEVER invent or assume dates, medical details, diagnoses, event names, reasons or any other detail.',
    'If something (such as a date) was not given, do not mention it and do not use placeholders like [date].',
    'Address the letter to the Head of the Department. Include the student name and register number in the sign-off.',
    'Output only the letter text, no commentary and no markdown.',
  ].join(' ');
  const prompt = `Student name: ${student.name}\nRegister number: ${student.username}\nPurpose: permission for ${form}\n\nStudent's own description:\n"""\n${description}\n"""`;
  try {
    return { text: await ask(process.env.MODEL_SONNET, system, prompt, 900), source: 'ai' };
  } catch (e) {
    // AI unavailable: fall back to a fixed template that only re-uses the student's own words.
    console.warn('[ai] letter fallback used -', String(e?.message || e).slice(0, 200));
    return { text: templateLetter({ student, type, description }), source: 'template' };
  }
}

function collect(kind, app) {
  const student = getUser(app.student_id);
  const base = { application: app.code, type: WORKFLOWS[kind].label, student: student.name, register_number: student.username, status: app.status, resubmission_round: app.round };
  const missing = [];
  const need = (label, v) => { if (v === null || v === undefined || String(v).trim() === '') missing.push(label); };
  let data;
  if (kind === 'blue') {
    data = { ...base, class_programme: app.programme, medical_reason: app.reason, date_of_absence: app.absence_date, date_of_resumption: app.resumption_date, total_days: app.total_days,
      subject_rows: rowsOf(app.id).map((r) => `${r.subject} / ${r.teacher_name} / ${r.period} / ${r.row_status}`) };
    need('class/programme', app.programme); need('medical reason', app.reason); need('date of absence', app.absence_date); need('date of resumption', app.resumption_date);
    if (!data.subject_rows.length) missing.push('subject rows');
  } else if (kind === 'yellow') {
    const grid = JSON.parse(app.period_grid || '{}');
    data = { ...base, activity_type: app.activity_type, event_name: app.event_name, start_date: app.start_date, end_date: app.end_date, class_programme: app.programme,
      participants: participantsOf(app.id).map((p) => `${p.name} (${p.username})`),
      periods_missed: Object.entries(grid).map(([d, p]) => `${d}: ${p.join(', ')}`) };
    need('activity type', app.activity_type); need('event name', app.event_name); need('start date', app.start_date); need('end date', app.end_date); need('class/programme', app.programme);
    if (!data.participants.length) missing.push('participants');
    if (!data.periods_missed.length) missing.push('period grid');
  } else {
    data = { ...base, form_type: app.type, student_description: app.description, letter_text: app.letter_text };
    need('student description', app.description); need('letter text', app.letter_text);
  }
  const dl = kind === 'letter' ? null : deadlineInfo(kind, app);
  if (dl?.deadline) data.submission_deadline = dl.deadline;
  data.approvals_so_far = historyOf(app.code).map((h) => `${h.stage_label}: ${h.decision}${h.reason ? ' (' + h.reason + ')' : ''}`);
  return { data, missing };
}

// Generates and stores a summary. Never throws to callers that don't want it: errors are stored as status='error'.
export async function generateSummary(kind, code) {
  const app = getApp(kind, code);
  if (!app) throw new Error('Application not found');
  const { data, missing } = collect(kind, app);
  const ins = db.prepare('INSERT INTO ai_summaries (app_code, status, content, error, model, created_at) VALUES (?,?,?,?,?,?)');
  const system = 'You summarise student attendance/approval applications for a Head of Department. Use ONLY the JSON data given. Do not invent or infer facts. Be concise: a 2-line overview, then 4-6 short bullet points (student, type, reason, dates, duration, key details, status). End with a line "Missing fields:" listing exactly the missing fields provided, or "none".';
  try {
    const text = await ask(process.env.MODEL_HAIKU, system, JSON.stringify({ data, missing_fields: missing }, null, 2), 500);
    ins.run(code, 'ok', text, null, process.env.MODEL_HAIKU, nowIso());
    return { ok: true };
  } catch (e) {
    const msg = String(e?.message || e).slice(0, 300);
    console.warn('[ai] summary fallback used for', code, '-', msg);
    // AI unavailable: store a rule-based summary built only from the stored data (clearly labelled).
    ins.run(code, 'ok', ruleSummary(data, missing), null, 'rule-based fallback', nowIso());
    return { ok: true, fallback: true };
  }
}

export const latestSummary = (code) =>
  db.prepare('SELECT status, content, error, model, created_at FROM ai_summaries WHERE app_code=? ORDER BY id DESC LIMIT 1').get(code) || null;
