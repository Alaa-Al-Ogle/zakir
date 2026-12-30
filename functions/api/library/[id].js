import { json, currentUser, isOwner } from '../../_lib/auth.js';

// Public: one piece of a file (?part=0,1,...). The page joins the pieces.
export async function onRequestGet({ request, env, params }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const part = Number(new URL(request.url).searchParams.get('part') || 0);
  if (!Number.isInteger(part) || part < 0) return json({ error: 'bad_request' }, 400);
  const row = await env.DB.prepare('SELECT data FROM library_chunks WHERE file_id = ? AND seq = ?')
    .bind(params.id, part).first();
  if (!row) return json({ error: 'not_found' }, 404);
  return new Response(new Uint8Array(row.data), {
    headers: { 'content-type': 'application/octet-stream', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' },
  });
}

export async function onRequestDelete({ request, env, params }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const user = await currentUser(env, request);
  if (!user) return json({ error: 'unauthorized' }, 401);
  if (!isOwner(env, user)) return json({ error: 'forbidden' }, 403);
  await env.DB.batch([
    // a lecture takes its summary and questions with it
    env.DB.prepare('DELETE FROM library_chunks WHERE file_id IN (SELECT id FROM library_files WHERE id = ? OR parent_id = ?)').bind(params.id, params.id),
    env.DB.prepare('DELETE FROM library_files WHERE id = ? OR parent_id = ?').bind(params.id, params.id),
  ]);
  return json({ ok: true });
}
