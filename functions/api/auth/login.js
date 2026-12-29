import { json, readJson, verifyPassword, createSession, sessionCookie } from '../../_lib/auth.js';

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_FAILURES = 5;           // per email or per IP inside the window

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'server' }, 500);

  const parsed = await readJson(request, 10000);
  if (parsed.error) return json({ error: parsed.error }, 400);

  const email = String(parsed.value.email ?? '').trim().toLowerCase();
  const password = String(parsed.value.password ?? '');
  if (!email || !password || password.length > 200) return json({ error: 'invalid_credentials' }, 401);

  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  const emailKey = 'email:' + email;
  const ipKey = 'ip:' + ip;
  const since = Date.now() - WINDOW_MS;

  const counted = await env.DB.prepare(
    'SELECT COUNT(*) AS n FROM login_failures WHERE key IN (?, ?) AND at > ?'
  ).bind(emailKey, ipKey, since).first();
  if (counted && counted.n >= MAX_FAILURES) return json({ error: 'too_many_attempts' }, 429);

  const row = await env.DB.prepare('SELECT id, email, name, pass_hash, salt, iterations FROM users WHERE email = ?')
    .bind(email)
    .first();
  // same error whether the email or the password is wrong
  if (!row || !(await verifyPassword(password, row))) {
    const now = Date.now();
    await env.DB.batch([
      env.DB.prepare('INSERT INTO login_failures (key, at) VALUES (?, ?)').bind(emailKey, now),
      env.DB.prepare('INSERT INTO login_failures (key, at) VALUES (?, ?)').bind(ipKey, now),
      env.DB.prepare('DELETE FROM login_failures WHERE at < ?').bind(since),
    ]);
    return json({ error: 'invalid_credentials' }, 401);
  }

  // a correct password clears the failures for this email
  await env.DB.prepare('DELETE FROM login_failures WHERE key = ?').bind(emailKey).run();
  const token = await createSession(env.DB, row.id, request);
  return json({ user: { email: row.email, name: row.name } }, 200, { 'set-cookie': sessionCookie(token) });
}
