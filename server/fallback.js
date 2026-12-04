// Offline fallbacks used ONLY when the Claude API is unavailable (no key, quota reached, network down).
// Pure functions, no imports. They never invent facts: they only re-arrange what the student typed / what is stored.

export function templateLetter({ student, type, description }) {
  const purpose = type === 'blue'
    ? 'permission for my absence due to medical reasons (Medical Leave - Blue Form)'
    : 'permission for my participation in a co-curricular / extra-curricular activity (Yellow Form)';
  return [
    'To,',
    'The Head of the Department,',
    'CHRIST (Deemed to be University), Bengaluru',
    '',
    `Subject: Request for ${type === 'blue' ? 'Medical Leave' : 'Co-curricular / Extra-curricular Activity'} permission`,
    '',
    'Respected Sir/Madam,',
    '',
    `I, ${student.name} (Register Number: ${student.username}), am writing to request ${purpose}.`,
    '',
    'The details of my situation are as follows:',
    String(description).trim(),
    '',
    'I kindly request you to consider my request and grant the permission. I will be grateful for your support.',
    '',
    'Thank you.',
    '',
    'Yours sincerely,',
    student.name,
    `Register Number: ${student.username}`,
  ].join('\n');
}

const label = (k) => k.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
const show = (v) => (Array.isArray(v) ? (v.length ? v.join('; ') : 'none') : v === null || v === undefined || String(v).trim() === '' ? 'not provided' : String(v));

export function ruleSummary(data, missing) {
  const lines = [
    `${data.type} ${data.application} for ${data.student} (${data.register_number}). Current status: ${data.status}.`,
    'Rule-based summary built only from the stored application data (AI summary unavailable).',
    '',
  ];
  const skip = new Set(['type', 'application', 'student', 'register_number', 'status']);
  lines.push(`- Student: ${data.student} (${data.register_number})`);
  for (const [k, v] of Object.entries(data)) if (!skip.has(k)) lines.push(`- ${label(k)}: ${show(v)}`);
  lines.push('', `Missing fields: ${missing.length ? missing.join(', ') : 'none'}`);
  return lines.join('\n');
}
