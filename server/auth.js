import express from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { db } from './db.js';

const SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-me';
if (!process.env.JWT_SECRET) console.warn('[auth] JWT_SECRET not set in .env - using an insecure dev default');

const cookieOpts = {
  httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production',
  maxAge: 8 * 3600 * 1000, path: '/',
};

// Loads the user fresh from the DB on every request, so role/identity can never be forged client-side.
export function requireAuth(req, res, next) {
  const token = req.cookies?.token;
  if (!token) return res.status(401).json({ error: 'Not logged in' });
  try {
    const p = jwt.verify(token, SECRET);
    const u = db.prepare('SELECT id, username, name, role, title FROM users WHERE id=?').get(p.id);
    if (!u) throw new Error('no user');
    req.user = u;
    next();
  } catch {
    res.status(401).json({ error: 'Session expired. Please log in again.' });
  }
}

export const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'You do not have permission for this action' });

export const auth = express.Router();

auth.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  const u = db.prepare('SELECT * FROM users WHERE username=?').get(String(username || '').trim());
  if (!u || !bcrypt.compareSync(String(password || ''), u.password_hash)) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }
  res.cookie('token', jwt.sign({ id: u.id }, SECRET, { expiresIn: '8h' }), cookieOpts);
  res.json({ user: { id: u.id, username: u.username, name: u.name, role: u.role, title: u.title } });
});

auth.post('/logout', (req, res) => {
  res.clearCookie('token', { path: '/' });
  res.json({ ok: true });
});

auth.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));

auth.post('/password', requireAuth, (req, res) => {
  const { current, next } = req.body || {};
  const u = db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id);
  if (!bcrypt.compareSync(String(current || ''), u.password_hash)) {
    return res.status(400).json({ error: 'Current password is incorrect' });
  }
  if (typeof next !== 'string' || next.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters' });
  }
  if (next === current) return res.status(400).json({ error: 'New password must differ from the current one' });
  db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(bcrypt.hashSync(next, 10), u.id);
  res.json({ ok: true });
});
