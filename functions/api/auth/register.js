import { json, readJson, hashPassword, createSession, sessionCookie } from '../../_lib/auth.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'server' }, 500);

  const parsed = await readJson(request, 10000);
  if (parsed.error) return json({ error: parsed.error }, 400);

  const email = String(parsed.value.email ?? '').trim().toLowerCase();
  const name = String(parsed.value.name ?? '').trim();
  const password = String(parsed.value.password ?? '');

  if (!name || name.length > 60) return json({ error: 'name_required' }, 400);
  if (email.length > 254 || !EMAIL.test(email)) return json({ error: 'invalid_email' }, 400);
  if (password.length < 8 || password.length > 200) return json({ error: 'short_password' }, 400);

  const exists = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
  if (exists) return json({ error: 'email_taken' }, 409);

  const id = crypto.randomUUID();
  const { hash, salt, iterations } = await hashPassword(password);
  try {
    await env.DB.prepare(
      'INSERT INTO users (id, email, name, pass_hash, salt, iterations, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
      .bind(id, email, name, hash, salt, iterations, Date.now())
      .run();
  } catch (e) {
    // two registrations with the same email at the same moment
    if (String(e).includes('UNIQUE')) return json({ error: 'email_taken' }, 409);
    return json({ error: 'server' }, 500);
  }

  const token = await createSession(env.DB, id, request);
  return json({ user: { email, name } }, 201, { 'set-cookie': sessionCookie(token) });
}
