import { json, readJson, currentUser, isOwner } from '../../../_lib/auth.js';

const HEX24 = /^[0-9a-f]{24}$/;
const YT = /^[A-Za-z0-9_-]{11}$/;
const newId = () => [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');

// Owner, or a buyer whose purchase is approved, gets the lessons. Everyone else gets nothing.
export async function onRequestGet({ request, env, params }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const user = await currentUser(env, request);
  if (!user) return json({ error: 'unauthorized' }, 401);
  const productId = String(params.id || '');
  if (!HEX24.test(productId)) return json({ error: 'not_found' }, 404);

  if (!isOwner(env, user)) {
    const bought = await env.DB.prepare(
      "SELECT id FROM orders WHERE user_id = ? AND product_id = ? AND status = 'approved' LIMIT 1"
    ).bind(user.id, productId).first();
    if (!bought) return json({ error: 'forbidden' }, 403);
  }

  const rows = await env.DB.prepare(
    'SELECT id, title, youtube_id AS youtubeId FROM lessons WHERE product_id = ? ORDER BY position ASC, created_at ASC'
  ).bind(productId).all();
  return json({ lessons: rows.results || [] });
}

// Owner only: add a lesson (YouTube ID is checked here, the page extracts it from the link)
export async function onRequestPost({ request, env, params }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const user = await currentUser(env, request);
  if (!user) return json({ error: 'unauthorized' }, 401);
  if (!isOwner(env, user)) return json({ error: 'forbidden' }, 403);
  const productId = String(params.id || '');
  if (!HEX24.test(productId)) return json({ error: 'not_found' }, 404);

  const parsed = await readJson(request, 1000);
  if (parsed.error) return json({ error: parsed.error }, 400);
  const title = String(parsed.value.title ?? '').trim();
  const youtubeId = String(parsed.value.youtubeId ?? '').trim();
  if (!title || title.length > 200 || !YT.test(youtubeId)) return json({ error: 'bad_request' }, 400);

  const product = await env.DB.prepare('SELECT id FROM products WHERE id = ?').bind(productId).first();
  if (!product) return json({ error: 'not_found' }, 404);
  const last = await env.DB.prepare('SELECT COALESCE(MAX(position), 0) AS p FROM lessons WHERE product_id = ?')
    .bind(productId).first();

  const id = newId();
  await env.DB.prepare(
    'INSERT INTO lessons (id, product_id, title, youtube_id, position, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).bind(id, productId, title, youtubeId, (last ? last.p : 0) + 1, Date.now()).run();
  return json({ id }, 201);
}
