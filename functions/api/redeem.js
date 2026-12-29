import { json, readJson, currentUser } from '../_lib/auth.js';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;

// Buyer enters the activation code the owner gave them. It works only from the buyer's own account.
export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const user = await currentUser(env, request);
  if (!user) return json({ error: 'unauthorized' }, 401);

  const parsed = await readJson(request, 500);
  if (parsed.error) return json({ error: parsed.error }, 400);
  const code = String(parsed.value.code ?? '').trim().toUpperCase();
  if (!/^[A-Z2-9]{10}$/.test(code)) return json({ error: 'invalid_code' }, 400);

  const key = 'redeem:' + user.id;
  const since = Date.now() - WINDOW_MS;
  const counted = await env.DB.prepare('SELECT COUNT(*) AS n FROM login_failures WHERE key = ? AND at > ?')
    .bind(key, since).first();
  if (counted && counted.n >= MAX_FAILURES) return json({ error: 'too_many_attempts' }, 429);

  const order = await env.DB.prepare(
    "SELECT id, product_id AS productId FROM orders WHERE code = ? AND user_id = ? AND status = 'code_issued'"
  ).bind(code, user.id).first();
  if (!order) {
    const now = Date.now();
    await env.DB.batch([
      env.DB.prepare('INSERT INTO login_failures (key, at) VALUES (?, ?)').bind(key, now),
      env.DB.prepare('DELETE FROM login_failures WHERE at < ?').bind(since),
    ]);
    return json({ error: 'invalid_code' }, 400);
  }

  await env.DB.prepare(
    "UPDATE orders SET status = 'approved', code = NULL, decided_at = ? WHERE id = ?"
  ).bind(Date.now(), order.id).run();
  return json({ productId: order.productId });
}
