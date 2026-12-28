import { json, currentUser } from '../../../_lib/auth.js';

// Sign a device out. Only sessions that belong to the signed-in user can be removed.
export async function onRequestDelete({ request, env, params }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const user = await currentUser(env, request);
  if (!user) return json({ error: 'unauthorized' }, 401);
  const id = String(params.id || '');
  if (!/^[0-9a-f]{16}$/.test(id)) return json({ error: 'bad_request' }, 400);

  await env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND substr(token_hash, 1, 16) = ?')
    .bind(user.id, id)
    .run();
  return json({ ok: true });
}
