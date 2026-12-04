import { db } from './db.js';

// Insert one in-app notification per unique user id.
export function notify(userIds, { app_code, kind, message }) {
  const ins = db.prepare(
    'INSERT INTO notifications (user_id, app_code, kind, message, link, is_read, created_at) VALUES (?,?,?,?,?,0,?)'
  );
  const ts = new Date().toISOString();
  for (const id of new Set(userIds.filter(Boolean))) {
    ins.run(id, app_code, kind, message, app_code ? `/apps/${app_code}` : null, ts);
  }
}
