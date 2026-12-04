import { db, getSetting } from './db.js';
import { WORKFLOWS } from './workflows.js';

const DAY = 86400000;
const toMs = (s) => Date.parse(s + 'T00:00:00Z');
export const todayStr = () => new Date().toLocaleDateString('en-CA'); // local YYYY-MM-DD
export const addDays = (s, n) => new Date(toMs(s) + n * DAY).toISOString().slice(0, 10);
export const diffDays = (a, b) => Math.round((toMs(a) - toMs(b)) / DAY); // a - b
export const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(toMs(s));

export const exceptionKey = (code) => `deadline_exception:${code}`;
export function getException(code) {
  const v = getSetting(exceptionKey(code));
  return v ? JSON.parse(v) : null;
}

// Deadline = N calendar days AFTER the resumption date (Blue) / end date (Yellow).
// Never computed from the first day of absence; nothing applies before the anchor date exists.
export function deadlineInfo(kind, row) {
  const cfg = WORKFLOWS[kind].deadline;
  if (!cfg) return null;
  const anchor = row[cfg.field];
  const days = Number(getSetting(cfg.setting, cfg.fallbackDays)) || cfg.fallbackDays;
  if (!isDate(anchor)) return { anchor: null, days_allowed: days, deadline: null };
  const deadline = addDays(anchor, days);
  const daysLeft = diffDays(deadline, todayStr());
  const exception = getException(row.code);
  const overdue = daysLeft < 0;
  return {
    anchor, anchor_label: cfg.field === 'resumption_date' ? 'resumption date' : 'end date',
    days_allowed: days, deadline, days_left: daysLeft,
    overdue, near: !overdue && daysLeft <= 3,
    exception,
    blocked: overdue && !exception,
  };
}
