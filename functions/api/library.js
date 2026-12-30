import { json, readJson, currentUser, isOwner } from '../_lib/auth.js';
import { placeFor, removeRole, newId } from '../_lib/library.js';

// Public: the list of lectures (no file contents here)
export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const rows = await env.DB.prepare(
    'SELECT id, college, year, term, subject, type, title, url, size, parent_id AS parentId, role, created_at AS createdAt FROM library_files ORDER BY college, year, term, subject, type, created_at'
  ).all();
  const subjects = await env.DB.prepare(
    'SELECT s.id, s.college, s.year, s.term, s.name, p.id AS courseId, p.title AS courseTitle, p.price_syp AS coursePrice ' +
    'FROM library_subjects s LEFT JOIN products p ON p.id = s.course_id ORDER BY s.created_at'
  ).all();
  const user = await currentUser(env, request);
  // the owner picks a subject's course from the store courses
  const courses = isOwner(env, user)
    ? (await env.DB.prepare("SELECT id, title FROM products WHERE kind = 'course' ORDER BY created_at DESC").all()).results || []
    : [];
  return json({ subjects: subjects.results || [], courses, files: rows.results || [], canManage: isOwner(env, user) });
}

// Owner only: add a lecture as a link (for files too big to upload)
export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const user = await currentUser(env, request);
  if (!user) return json({ error: 'unauthorized' }, 401);
  if (!isOwner(env, user)) return json({ error: 'forbidden' }, 403);

  const parsed = await readJson(request, 4000);
  if (parsed.error) return json({ error: parsed.error }, parsed.error === 'too_large' ? 413 : 400);
  const place = await placeFor(env.DB, (k) => parsed.value[k]);
  const url = String(parsed.value.url ?? '').trim();
  if (!place || url.length > 500 || !/^https:\/\/[^\s]+$/.test(url)) return json({ error: 'bad_request' }, 400);

  const { meta, parentId, role } = place;
  const id = newId();
  await env.DB.batch([
    ...(parentId ? removeRole(env.DB, parentId, role) : []),
    env.DB.prepare(
      'INSERT INTO library_files (id, college, year, term, subject, type, title, url, size, created_at, parent_id, role) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)'
    ).bind(id, meta.college, meta.year, meta.term, meta.subject, meta.type, meta.title, url, Date.now(), parentId, role),
  ]);
  return json({ id }, 201);
}
