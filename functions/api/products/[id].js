import { json, currentUser, isOwner } from '../../_lib/auth.js';

// Owner only: delete a product
export async function onRequestDelete({ request, env, params }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const user = await currentUser(env, request);
  if (!user) return json({ error: 'unauthorized' }, 401);
  if (!isOwner(env, user)) return json({ error: 'forbidden' }, 403);

  const id = String(params.id || '');
  if (!/^[0-9a-f]{24}$/.test(id)) return json({ error: 'not_found' }, 404);
  const res = await env.DB.prepare('DELETE FROM products WHERE id = ?').bind(id).run();
  if (!res.meta || res.meta.changes === 0) return json({ error: 'not_found' }, 404);
  return json({ ok: true });
}
