import { json, readJson, currentUser } from '../_lib/auth.js';

// Create a read-only public link for one summary. Anyone with the link can read it.
export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const user = await currentUser(env, request);
  if (!user) return json({ error: 'unauthorized' }, 401);

  const parsed = await readJson(request, 200000);
  if (parsed.error) return json({ error: parsed.error }, parsed.error === 'too_large' ? 413 : 400);

  const title = String(parsed.value.title ?? '').trim();
  const content = String(parsed.value.content ?? '');
  if (!title || title.length > 200) return json({ error: 'bad_request' }, 400);
  if (content.length > 100000) return json({ error: 'too_large' }, 413);

  const id = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  await env.DB.prepare('INSERT INTO shared_notes (id, user_id, title, content, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(id, user.id, title, content, Date.now())
    .run();
  return json({ id }, 201);
}
