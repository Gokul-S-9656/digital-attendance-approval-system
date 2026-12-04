export async function letterPart({ alex, gokul, ste, vin, check, act }, st) {
  const letterText = 'Dear Sir, I request permission for my absence due to fever. Regards, Alex Mathew Shaji (2548403)';
  console.log('--- permission letter: Stephen rejects, fresh letter, HOD rejects, then approval ---');
  let r = await alex.post('/letters', { type: 'blue', description: 'I had fever', letter_text: letterText });
  const pl1 = r.j.code;
  check('letter created PL-0001', pl1 === 'PL-0001', JSON.stringify(r));
  const gen = await alex.post('/letters/generate', { type: 'blue', description: 'I had a fever for two days' });
  check('letter generation never fails: AI or template fallback', gen.s === 200 && ['ai', 'template'].includes(gen.j.source) && /2548403/.test(gen.j.letter_text), JSON.stringify(gen.j).slice(0, 200));
  check('fallback letter keeps the student own words only', gen.j.source !== 'template' || gen.j.letter_text.includes('I had a fever for two days'));
  check('student submits letter', (await alex.post(`/apps/${pl1}/submit`)).s === 200);
  check('other student cannot see my letter', (await gokul.get(`/apps/${pl1}`)).s === 404);
  check('HOD cannot act before Stephen (not current stage)', (await act(vin, pl1, 'approve')).s === 403);
  check('student cannot approve', (await act(alex, pl1, 'approve')).s === 403);
  check('reject needs reason', (await act(ste, pl1, 'reject', '')).s === 400);
  check('Stephen rejects with reason', (await act(ste, pl1, 'reject', 'Please mention the dates')).s === 200);
  r = await alex.get(`/apps/${pl1}`);
  check('letter status rejected + history kept', r.j.app.status === 'rejected' && r.j.history.some((h) => h.decision === 'rejected' && h.reason === 'Please mention the dates'));
  check('rejected letter cannot be resubmitted', (await alex.post(`/apps/${pl1}/submit`)).s === 409);
  check('rejected letter does NOT unlock blue form', (await alex.post('/blue', { letter_code: pl1 })).s === 403);

  r = await alex.post('/letters', { type: 'blue', description: 'fever', letter_text: letterText + ' (fresh)' });
  const pl2 = r.j.code;
  await alex.post(`/apps/${pl2}/submit`);
  check('Stephen approves fresh letter', (await act(ste, pl2, 'approve')).s === 200);
  check('HOD rejects -> back to Stephen', (await act(vin, pl2, 'reject', 'Need more detail')).s === 200);
  r = await alex.get(`/apps/${pl2}`);
  check('letter back at stage 1 pending', r.j.stages[0].status === 'pending' && r.j.stages[1].status === 'waiting' && r.j.app.current_seq === 1);
  check('summary NOT visible to student (backend)', r.j.summary === undefined && r.j.permissions.can_view_summary === false);
  check('Stephen approves again', (await act(ste, pl2, 'approve')).s === 200);
  check('blue form still locked before HOD approves', (await alex.post('/blue', { letter_code: pl2 })).s === 403);
  check('HOD approves letter', (await act(vin, pl2, 'approve')).s === 200);
  check('yellow form NOT unlocked by blue letter', (await alex.post('/yellow', { letter_code: pl2 })).s === 403);
  check("another student can't use my letter", (await gokul.post('/blue', { letter_code: pl2 })).s === 404);
  st.pl2 = pl2;
}
