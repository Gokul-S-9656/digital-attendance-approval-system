// End-to-end smoke test against a throwaway DB (smoke.db) on port 3999. Run: npm run smoke
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import Database from 'better-sqlite3';

const PORT = 3999, BASE = `http://localhost:${PORT}/api`, DBF = 'smoke.db';
for (const f of [DBF, DBF + '-wal', DBF + '-shm']) fs.rmSync(f, { force: true });
const srv = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, PORT, DB_FILE: DBF, JWT_SECRET: 'smoke' }, stdio: ['ignore', 'pipe', 'pipe'] });
srv.stderr.on('data', (d) => process.stderr.write('[srv] ' + d));
await new Promise((res, rej) => { srv.stdout.on('data', (d) => /listening/.test(d) && res()); setTimeout(() => rej(new Error('server did not start')), 15000); });

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : '  ' + extra}`); };
const ymd = (offset) => new Date(Date.now() + offset * 86400000).toLocaleDateString('en-CA');

class C {
  constructor() { this.cookie = ''; }
  async call(method, path, body) {
    const res = await fetch(BASE + path, { method, headers: { 'Content-Type': 'application/json', cookie: this.cookie }, body: body ? JSON.stringify(body) : undefined });
    const sc = res.headers.get('set-cookie'); if (sc) this.cookie = sc.split(';')[0];
    return { s: res.status, j: await res.json().catch(() => ({})) };
  }
  get = (p) => this.call('GET', p); post = (p, b) => this.call('POST', p, b || {}); put = (p, b) => this.call('PUT', p, b);
}
async function login(u, p = u) { const c = new C(); const r = await c.post('/auth/login', { username: u, password: p }); if (r.s !== 200) throw new Error('login failed ' + u); return c; }
const act = (c, code, decision, reason) => c.post(`/apps/${code}/decision`, { decision, reason });

try {
  console.log('--- auth ---');
  check('wrong password rejected', (await new C().post('/auth/login', { username: '2548403', password: 'x' })).s === 401);
  check('unauthenticated API blocked', (await new C().get('/dashboard/student')).s === 401);
  const [alex, gokul, teena, ste, vin, day, t1, t2] = await Promise.all(['2548403', '2548411', '2548429', 'stephen.r', 'vinay.k', 'dayana.david', 'demo.teacher1', 'demo.teacher2'].map((u) => login(u)));
  check('student cannot open faculty inbox', (await alex.get('/dashboard/inbox')).s === 403);
  check('password change needs correct current', (await teena.post('/auth/password', { current: 'bad', next: 'newpass1' })).s === 400);
  check('password change works', (await teena.post('/auth/password', { current: '2548429', next: 'newpass1' })).s === 200 && (await new C().post('/auth/login', { username: '2548429', password: 'newpass1' })).s === 200);

  await (await import('./smoke2.js')).run({ alex, gokul, teena, ste, vin, day, t1, t2, check, act, ymd, DBF });
} catch (e) { fail++; console.log('FAIL  crashed:', e.message); }
console.log(`\n${pass} passed, ${fail} failed`);
srv.kill();
setTimeout(() => { for (const f of [DBF, DBF + '-wal', DBF + '-shm']) fs.rmSync(f, { force: true }); process.exit(fail ? 1 : 0); }, 500);
