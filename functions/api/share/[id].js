import { json, currentUser } from '../../_lib/auth.js';

const VALID = /^[0-9a-f]{32}$/;

// Public read of a shared summary (no sign-in needed).
export async function onRequestGet({ env, params }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const id = String(params.id || '');
  if (!VALID.test(id)) return json({ error: 'not_found' }, 404);
  const row = await env.DB.prepare('SELECT title, content, created_at FROM shared_notes WHERE id = ?').bind(id).first();
  if (!row) return json({ error: 'not_found' }, 404);
  return json({ title: row.title, content: row.content, createdAt: row.created_at });
}

// Owner stops sharing.
export async function onRequestDelete({ request, env, params }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const user = await currentUser(env, request);
  if (!user) return json({ error: 'unauthorized' }, 401);
  const id = String(params.id || '');
  if (!VALID.test(id)) return json({ error: 'not_found' }, 404);
  await env.DB.prepare('DELETE FROM shared_notes WHERE id = ? AND user_id = ?').bind(id, user.id).run();
  return json({ ok: true });
}
