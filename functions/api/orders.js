import { json, readJson, currentUser, isOwner } from '../_lib/auth.js';

const HEX24 = /^[0-9a-f]{24}$/;
const newId = () => [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');

// Buyers see their own orders. The owner sees all orders with buyer details.
export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const user = await currentUser(env, request);
  if (!user) return json({ error: 'unauthorized' }, 401);

  if (isOwner(env, user)) {
    const rows = await env.DB.prepare(
      `SELECT o.id, o.status, o.proof, o.code, o.product_id AS productId, o.created_at AS createdAt, o.decided_at AS decidedAt,
              p.title AS productTitle, u.email AS buyerEmail, u.name AS buyerName
       FROM orders o JOIN products p ON p.id = o.product_id JOIN users u ON u.id = o.user_id
       ORDER BY o.created_at DESC`
    ).all();
    return json({ orders: rows.results || [], isOwner: true });
  }

  const rows = await env.DB.prepare(
    `SELECT o.id, o.status, o.product_id AS productId, o.created_at AS createdAt, o.decided_at AS decidedAt,
            p.title AS productTitle
     FROM orders o JOIN products p ON p.id = o.product_id
     WHERE o.user_id = ? ORDER BY o.created_at DESC`
  ).bind(user.id).all();
  return json({ orders: rows.results || [], isOwner: false });
}

// A buyer sends a payment reference for a product
export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const user = await currentUser(env, request);
  if (!user) return json({ error: 'unauthorized' }, 401);
  if (isOwner(env, user)) return json({ error: 'forbidden' }, 403);

  const parsed = await readJson(request, 2000);
  if (parsed.error) return json({ error: parsed.error }, parsed.error === 'too_large' ? 413 : 400);
  const productId = String(parsed.value.productId ?? '');
  const proof = String(parsed.value.proof ?? '').trim();
  if (!HEX24.test(productId) || !proof || proof.length > 200) return json({ error: 'bad_request' }, 400);

  const product = await env.DB.prepare('SELECT id FROM products WHERE id = ?').bind(productId).first();
  if (!product) return json({ error: 'not_found' }, 404);

  const existing = await env.DB.prepare(
    "SELECT status FROM orders WHERE user_id = ? AND product_id = ? AND status IN ('pending', 'approved') LIMIT 1"
  ).bind(user.id, productId).first();
  if (existing && existing.status === 'approved') return json({ error: 'already_owned' }, 409);
  if (existing) return json({ error: 'already_pending' }, 409);

  const id = newId();
  await env.DB.prepare(
    "INSERT INTO orders (id, user_id, product_id, status, proof, created_at) VALUES (?, ?, ?, 'pending', ?, ?)"
  ).bind(id, user.id, productId, proof, Date.now()).run();
  return json({ id }, 201);
}
