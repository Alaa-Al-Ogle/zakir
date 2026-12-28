import { json, readJson, currentUser, MAX_DATA_CHARS } from '../_lib/auth.js';

// Each account keeps one snapshot of its app data (localStorage keys "zakir.*").
export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const user = await currentUser(env, request);
  if (!user) return json({ error: 'unauthorized' }, 401);

  const row = await env.DB.prepare('SELECT data, updated_at FROM user_data WHERE user_id = ?').bind(user.id).first();
  return json({ data: row ? JSON.parse(row.data) : null, updatedAt: row ? row.updated_at : null });
}

export async function onRequestPut({ request, env }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const user = await currentUser(env, request);
  if (!user) return json({ error: 'unauthorized' }, 401);

  const parsed = await readJson(request, MAX_DATA_CHARS + 100000);
  if (parsed.error) return json({ error: parsed.error }, parsed.error === 'too_large' ? 413 : 400);

  const data = parsed.value.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return json({ error: 'bad_request' }, 400);
  const keys = Object.keys(data);
  if (keys.length > 50) return json({ error: 'bad_request' }, 400);
  for (const key of keys) {
    if (!key.startsWith('zakir.') || key === 'zakir.account' || typeof data[key] !== 'string') {
      return json({ error: 'bad_request' }, 400);
    }
  }

  const text = JSON.stringify(data);
  if (text.length > MAX_DATA_CHARS) return json({ error: 'too_large' }, 413);

  const now = Date.now();
  await env.DB.prepare(
    'INSERT INTO user_data (user_id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at'
  )
    .bind(user.id, text, now)
    .run();
  return json({ ok: true, updatedAt: now });
}
