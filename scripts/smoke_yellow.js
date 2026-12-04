import Database from 'better-sqlite3';

export async function yellowPart({ alex, gokul, teena, ste, vin, day, check, act, ymd, DBF }) {
  console.log('--- yellow form + deadlines ---');
  let r = await alex.post('/letters', { type: 'yellow', description: 'hackathon', letter_text: 'Dear Sir, permission for a hackathon. Alex (2548403) and the team.' });
  const pl3 = r.j.code;
  await alex.post(`/apps/${pl3}/submit`); await act(ste, pl3, 'approve'); await act(vin, pl3, 'approve');
  const yel = (await alex.post('/yellow', { letter_code: pl3 })).j.code;
  check('yellow form created YEL-0001', yel === 'YEL-0001');
  const gid = (await alex.get('/people/students?q=2548411')).j[0].id;
  check('student search by name works', (await alex.get('/people/students?q=Teena')).j.some((s) => s.username === '2548429'));
  const yf = { activity_type: 'Co-curricular', event_name: 'Hackathon', start_date: ymd(-20), end_date: ymd(-12), programme: 'Class A', participant_ids: [gid], period_grid: { [ymd(-20)]: ['M1', 'P1'] } };
  check('yellow saved with participants', (await alex.put(`/yellow/${yel}`, yf)).s === 200);
  r = await alex.post(`/apps/${yel}/submit`);
  check('yellow BLOCKED: end date + 7 days passed', r.s === 403 && /deadline/i.test(r.j.error || ''), JSON.stringify(r));
  check('student cannot grant exception', (await alex.post(`/apps/${yel}/exception`)).s === 403);
  check('coordinator sees blocked draft in overview', (await day.get('/overview')).j.blocked.some((b) => b.code === yel));
  check('coordinator grants exception', (await day.post(`/apps/${yel}/exception`, { note: 'demo' })).s === 200);
  check('submit allowed after exception', (await alex.post(`/apps/${yel}/submit`)).s === 200);
  check('participant (Gokul) can view', (await gokul.get(`/apps/${yel}`)).s === 200);
  check('participant cannot edit/submit', (await gokul.put(`/yellow/${yel}`, yf)).s === 404 && (await gokul.post(`/apps/${yel}/submit`)).s === 403);
  check('non-participant (Teena) cannot view', (await teena.get(`/apps/${yel}`)).s === 404);
  check('Gokul got submission notification', (await gokul.get('/notifications')).j.items.some((n) => n.app_code === yel));
  check('HOD cannot skip stages', (await act(vin, yel, 'approve')).s === 403);
  check('Stephen faculty-in-charge approves', (await act(ste, yel, 'approve')).s === 200);
  r = await alex.get(`/apps/${yel}`);
  check('two separate Stephen stages in data', r.j.stages[0].stage_key === 'faculty_incharge' && r.j.stages[1].stage_key === 'class_teacher' && r.j.stages[1].status === 'pending');
  check('Stephen class-teacher approves', (await act(ste, yel, 'approve')).s === 200);
  check('HOD approves', (await act(vin, yel, 'approve')).s === 200);
  check('Coordinator final', (await act(day, yel, 'approve')).s === 200);
  check('yellow COMPLETED', (await gokul.get(`/apps/${yel}`)).j.app.status === 'completed');
  check('participant notified of final approval', (await gokul.get('/notifications')).j.items.some((n) => n.kind === 'final' && n.app_code === yel));

  console.log('--- overview, notifications, append-only history ---');
  r = await day.get('/overview');
  check('overview counts present', r.j.counts.blue.approved === 1 && r.j.counts.yellow.approved === 1 && r.j.all.length >= 4, JSON.stringify(r.j.counts));
  check('overview forbidden for HOD', (await vin.get('/overview')).s === 403);
  check('unread count works', (await alex.get('/notifications/unread-count')).j.unread > 0);
  await alex.post('/notifications/read-all');
  check('read-all works', (await alex.get('/notifications/unread-count')).j.unread === 0);
  const raw = new Database(DBF);
  let blocked = 0;
  try { raw.prepare('UPDATE approval_history SET reason=? WHERE id=1').run('x'); } catch { blocked++; }
  try { raw.prepare('DELETE FROM approval_history WHERE id=1').run(); } catch { blocked++; }
  raw.close();
  check('approval_history is append-only (UPDATE and DELETE blocked)', blocked === 2);
}
