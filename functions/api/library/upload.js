import { json, currentUser, isOwner } from '../../_lib/auth.js';
import { placeFor, removeRole, newId, CHUNK_BYTES, MAX_FILE_BYTES, MAX_TOTAL_BYTES } from '../../_lib/library.js';

// Owner only: upload a PDF. The body is the file; its details are in the query string.
export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const user = await currentUser(env, request);
  if (!user) return json({ error: 'unauthorized' }, 401);
  if (!isOwner(env, user)) return json({ error: 'forbidden' }, 403);
  // A non-simple content type means other sites cannot post here without permission
  if ((request.headers.get('content-type') || '') !== 'application/pdf') return json({ error: 'bad_request' }, 400);
  if (Number(request.headers.get('content-length') || 0) > MAX_FILE_BYTES) return json({ error: 'too_large' }, 413);

  const params = new URL(request.url).searchParams;
  const place = await placeFor(env.DB, (k) => params.get(k));
  if (!place) return json({ error: 'bad_request' }, 400);

  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > MAX_FILE_BYTES) return json({ error: 'too_large' }, 413);
  if (String.fromCharCode(...bytes.subarray(0, 4)) !== '%PDF') return json({ error: 'not_pdf' }, 400);
  const used = await env.DB.prepare('SELECT COALESCE(SUM(size), 0) AS total FROM library_files').first();
  if (used.total + bytes.length > MAX_TOTAL_BYTES) return json({ error: 'storage_full' }, 507);

  const { meta, parentId, role } = place;
  const id = newId();
  const statements = [
    ...(parentId ? removeRole(env.DB, parentId, role) : []),
    env.DB.prepare(
      'INSERT INTO library_files (id, college, year, term, subject, type, title, url, size, created_at, parent_id, role) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)'
    ).bind(id, meta.college, meta.year, meta.term, meta.subject, meta.type, meta.title, bytes.length, Date.now(), parentId, role),
  ];
  for (let seq = 0; seq * CHUNK_BYTES < bytes.length; seq++) {
    statements.push(
      env.DB.prepare('INSERT INTO library_chunks (file_id, seq, data) VALUES (?, ?, ?)')
        .bind(id, seq, bytes.slice(seq * CHUNK_BYTES, (seq + 1) * CHUNK_BYTES))
    );
  }
  await env.DB.batch(statements); // all or nothing
  return json({ id }, 201);
}
