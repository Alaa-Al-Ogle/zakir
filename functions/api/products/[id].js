import { json, readJson, currentUser, isOwner } from '../../_lib/auth.js';

const KINDS = ['course', 'file', 'book', 'tool'];

// Owner only: delete a product
export async function onRequestDelete({ request, env, params }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const user = await currentUser(env, request);
  if (!user) return json({ error: 'unauthorized' }, 401);
  if (!isOwner(env, user)) return json({ error: 'forbidden' }, 403);

  const id = String(params.id || '');
  if (!/^[0-9a-f]{24}$/.test(id)) return json({ error: 'not_found' }, 404);
  await env.DB.prepare('DELETE FROM orders WHERE product_id = ?').bind(id).run();
  await env.DB.prepare('DELETE FROM lessons WHERE product_id = ?').bind(id).run();
  const res = await env.DB.prepare('DELETE FROM products WHERE id = ?').bind(id).run();
  if (!res.meta || res.meta.changes === 0) return json({ error: 'not_found' }, 404);
  return json({ ok: true });
}

// Owner only: edit a product (title, description, kind, price)
export async function onRequestPut({ request, env, params }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const user = await currentUser(env, request);
  if (!user) return json({ error: 'unauthorized' }, 401);
  if (!isOwner(env, user)) return json({ error: 'forbidden' }, 403);

  const id = String(params.id || '');
  if (!/^[0-9a-f]{24}$/.test(id)) return json({ error: 'not_found' }, 404);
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

  const res = await env.DB.prepare(
    'UPDATE products SET title = ?, description = ?, kind = ?, price_syp = ?, contact_whatsapp = ?, image_url = ? WHERE id = ?'
  ).bind(title, description, kind, price, contact || null, imageUrl || null, id).run();
  if (!res.meta || res.meta.changes === 0) return json({ error: 'not_found' }, 404);
  return json({ ok: true });
}
