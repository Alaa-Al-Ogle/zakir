import { json, readJson, currentUser, isOwner } from '../_lib/auth.js';

export const KINDS = ['course', 'file', 'book', 'tool'];

// Public: anyone can see the catalogue (no file links here)
export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const rows = await env.DB.prepare(
    'SELECT id, title, description, kind, price_syp AS priceSyp, contact_whatsapp AS contactWhatsapp, image_url AS imageUrl, created_at AS createdAt FROM products ORDER BY created_at DESC'
  ).all();
  // canManage tells the page whether to show owner controls; the owner email itself is never sent
  const user = await currentUser(env, request);
  return json({ products: rows.results || [], canManage: isOwner(env, user) });
}

// Owner only: add a product
export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const user = await currentUser(env, request);
  if (!user) return json({ error: 'unauthorized' }, 401);
  if (!isOwner(env, user)) return json({ error: 'forbidden' }, 403);

  const parsed = await readJson(request, 10000);
  if (parsed.error) return json({ error: parsed.error }, parsed.error === 'too_large' ? 413 : 400);

  const title = String(parsed.value.title ?? '').trim();
  const description = String(parsed.value.description ?? '').trim();
  const kind = String(parsed.value.kind ?? '');
  const price = Number(parsed.value.priceSyp);
  if (!title || title.length > 200) return json({ error: 'bad_request' }, 400);
  if (description.length > 2000) return json({ error: 'too_large' }, 413);
  if (!KINDS.includes(kind)) return json({ error: 'bad_request' }, 400);
  if (!Number.isInteger(price) || price < 0 || price > 1e12) return json({ error: 'bad_request' }, 400);
  const contact = String(parsed.value.contactWhatsapp ?? '').trim();
  if (contact && !/^\+?[0-9]{6,20}$/.test(contact)) return json({ error: 'bad_request' }, 400);
  const imageUrl = String(parsed.value.imageUrl ?? '').trim();
  if (imageUrl && (imageUrl.length > 500 || !/^https:\/\//.test(imageUrl))) return json({ error: 'bad_request' }, 400);

  const id = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');
  await env.DB.prepare(
    'INSERT INTO products (id, title, description, kind, price_syp, contact_whatsapp, image_url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(id, title, description, kind, price, contact || null, imageUrl || null, Date.now()).run();
  return json({ id }, 201);
}
