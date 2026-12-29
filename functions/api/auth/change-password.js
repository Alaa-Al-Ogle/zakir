import { json, readJson, currentUser, verifyPassword, hashPassword } from '../../_lib/auth.js';

// Signed-in user changes their own password. Other devices are signed out.
export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const user = await currentUser(env, request);
  if (!user) return json({ error: 'unauthorized' }, 401);

  const parsed = await readJson(request, 1000);
  if (parsed.error) return json({ error: parsed.error }, 400);
  const current = String(parsed.value.current ?? '');
  const next = String(parsed.value.next ?? '');
  if (next.length < 8 || next.length > 200) return json({ error: 'weak_password' }, 400);

  const row = await env.DB.prepare('SELECT pass_hash, salt, iterations FROM users WHERE id = ?').bind(user.id).first();
  if (!row || !(await verifyPassword(current, row))) return json({ error: 'invalid_credentials' }, 401);

  const { hash, salt, iterations } = await hashPassword(next);
  await env.DB.prepare('UPDATE users SET pass_hash = ?, salt = ?, iterations = ? WHERE id = ?')
    .bind(hash, salt, iterations, user.id).run();
  return json({ ok: true });
}
