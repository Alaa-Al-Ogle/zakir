import { json, readJson, verifyPassword, createSession, sessionCookie } from '../../_lib/auth.js';

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'server' }, 500);

  const parsed = await readJson(request, 10000);
  if (parsed.error) return json({ error: parsed.error }, 400);

  const email = String(parsed.value.email ?? '').trim().toLowerCase();
  const password = String(parsed.value.password ?? '');
  if (!email || !password || password.length > 200) return json({ error: 'invalid_credentials' }, 401);

  const row = await env.DB.prepare('SELECT id, email, name, pass_hash, salt, iterations FROM users WHERE email = ?')
    .bind(email)
    .first();
  // same error whether the email or the password is wrong
  if (!row || !(await verifyPassword(password, row))) return json({ error: 'invalid_credentials' }, 401);

  const token = await createSession(env.DB, row.id, request);
  return json({ user: { email: row.email, name: row.name } }, 200, { 'set-cookie': sessionCookie(token) });
}
