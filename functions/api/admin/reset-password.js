import { json, readJson, currentUser, isOwner, hashPassword, newActivationCode } from '../../_lib/auth.js';

// Owner only: set a temporary password for a user who asked for help (the owner sends it on WhatsApp).
// All of that user's sessions are signed out.
export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const user = await currentUser(env, request);
  if (!user) return json({ error: 'unauthorized' }, 401);
  if (!isOwner(env, user)) return json({ error: 'forbidden' }, 403);

  const parsed = await readJson(request, 500);
  if (parsed.error) return json({ error: parsed.error }, 400);
  const email = String(parsed.value.email ?? '').trim().toLowerCase();
  if (!email) return json({ error: 'bad_request' }, 400);

  const target = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
  if (!target) return json({ error: 'not_found' }, 404);

  const tempPassword = newActivationCode() + 'a1';
  const { hash, salt, iterations } = await hashPassword(tempPassword);
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET pass_hash = ?, salt = ?, iterations = ? WHERE id = ?').bind(hash, salt, iterations, target.id),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(target.id),
  ]);
  return json({ tempPassword }, 201);
}
