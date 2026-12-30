import { json, currentUser, isOwner } from '../../_lib/auth.js';

// Owner only: a JSON copy of the store data. Password hashes, salts and session tokens are left out.
export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const user = await currentUser(env, request);
  if (!user) return json({ error: 'unauthorized' }, 401);
  if (!isOwner(env, user)) return json({ error: 'forbidden' }, 403);

  const q = (sql) => env.DB.prepare(sql).all().then((r) => r.results || []);
  const data = {
    exportedAt: new Date().toISOString(),
    users: await q('SELECT id, email, name, created_at FROM users'),
    products: await q('SELECT * FROM products'),
    lessons: await q('SELECT * FROM lessons'),
    library_subjects: await q('SELECT * FROM library_subjects'),
    library_files: await q('SELECT * FROM library_files'),
    orders: await q('SELECT * FROM orders'),
    site_settings: await q('SELECT * FROM site_settings'),
    user_data: await q('SELECT user_id, data, updated_at FROM user_data'),
  };
  return new Response(JSON.stringify(data), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': 'attachment; filename="zakir-backup.json"',
      'cache-control': 'no-store',
    },
  });
}
