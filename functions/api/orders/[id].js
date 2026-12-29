import { json, readJson, currentUser, isOwner } from '../../_lib/auth.js';

// Owner only: approve or reject a pending order
export async function onRequestPut({ request, env, params }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const user = await currentUser(env, request);
  if (!user) return json({ error: 'unauthorized' }, 401);
  if (!isOwner(env, user)) return json({ error: 'forbidden' }, 403);

  const id = String(params.id || '');
  if (!/^[0-9a-f]{24}$/.test(id)) return json({ error: 'not_found' }, 404);
  const parsed = await readJson(request, 200);
  if (parsed.error) return json({ error: parsed.error }, 400);
  const status = parsed.value.status;
  if (status !== 'approved' && status !== 'rejected') return json({ error: 'bad_request' }, 400);

  const res = await env.DB.prepare(
    "UPDATE orders SET status = ?, decided_at = ? WHERE id = ? AND status = 'pending'"
  ).bind(status, Date.now(), id).run();
  if (!res.meta || res.meta.changes === 0) return json({ error: 'not_found' }, 404);
  return json({ ok: true });
}
