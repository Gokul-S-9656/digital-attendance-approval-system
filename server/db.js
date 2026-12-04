import 'dotenv/config';
import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCHEMA_A, SCHEMA_B } from './schema.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const db = new Database(process.env.DB_FILE || path.join(root, 'data.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(SCHEMA_A);
db.exec(SCHEMA_B);

const now = () => new Date().toISOString();

db.prepare(`INSERT OR IGNORE INTO settings (key, value) VALUES ('blue_deadline_days','10'), ('yellow_deadline_days','7')`).run();

const SEED = [
  ['2548403', 'Alex Mathew Shaji', 'student', 'Student', 0],
  ['2548411', 'Gokul S', 'student', 'Student', 0],
  ['2548429', 'Teena Tom', 'student', 'Student', 0],
  ['stephen.r', 'Dr Stephen R', 'faculty', 'Faculty In-charge & Class Teacher', 0],
  ['vinay.k', 'Dr Vinay K.', 'hod', 'Head of Department', 0],
  ['dayana.david', 'Dayana David', 'coordinator', 'Coordinator / Admin', 0],
  ['demo.teacher1', 'Demo Subject Teacher 1', 'faculty', 'DEMO subject teacher', 1],
  ['demo.teacher2', 'Demo Subject Teacher 2', 'faculty', 'DEMO subject teacher', 1],
];

if (db.prepare('SELECT COUNT(*) AS n FROM users').get().n === 0) {
  const ins = db.prepare(
    'INSERT INTO users (username, name, role, title, password_hash, is_demo, created_at) VALUES (?,?,?,?,?,?,?)'
  );
  db.transaction(() => {
    for (const [u, name, role, title, demo] of SEED) {
      ins.run(u, name, role, title, bcrypt.hashSync(u, 10), demo, now()); // password = username (demo only)
    }
  })();
  console.log('[db] seeded', SEED.length, 'users');
}

export const getSetting = (key, fallback = null) =>
  db.prepare('SELECT value FROM settings WHERE key=?').get(key)?.value ?? fallback;
export const setSetting = (key, value) =>
  db.prepare('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key, value);
