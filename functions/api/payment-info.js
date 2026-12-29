import { json, readJson, currentUser, isOwner } from '../_lib/auth.js';

// Public: the payment instructions shown to buyers (Sham Cash account details)
export async function onRequestGet({ env }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const row = await env.DB.prepare("SELECT value FROM site_settings WHERE key = 'payment_info'").first();
  return json({ text: row ? row.value : '' });
}

// Owner only: edit the payment instructions
export async function onRequestPut({ request, env }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const user = await currentUser(env, request);
  if (!user) return json({ error: 'unauthorized' }, 401);
  if (!isOwner(env, user)) return json({ error: 'forbidden' }, 403);

  const parsed = await readJson(request, 2000);
  if (parsed.error) return json({ error: parsed.error }, 400);
  const text = String(parsed.value.text ?? '').trim();
  if (text.length > 1000) return json({ error: 'too_large' }, 413);

  await env.DB.prepare(
    "INSERT INTO site_settings (key, value) VALUES ('payment_info', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  ).bind(text).run();
  return json({ ok: true });
}
