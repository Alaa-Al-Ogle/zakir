import { json, currentUser, isOwner, newActivationCode } from '../../../_lib/auth.js';

// Owner only: issue an activation code for a pending order. The code works only for that buyer.
export async function onRequestPost({ request, env, params }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const user = await currentUser(env, request);
  if (!user) return json({ error: 'unauthorized' }, 401);
  if (!isOwner(env, user)) return json({ error: 'forbidden' }, 403);

  const id = String(params.id || '');
  if (!/^[0-9a-f]{24}$/.test(id)) return json({ error: 'not_found' }, 404);

  const code = newActivationCode();
  const res = await env.DB.prepare(
    "UPDATE orders SET status = 'code_issued', code = ? WHERE id = ? AND status = 'pending'"
  ).bind(code, id).run();
  if (!res.meta || res.meta.changes === 0) return json({ error: 'not_found' }, 404);
  return json({ code }, 201);
}
