import { json, readJson, currentUser, isOwner } from '../../_lib/auth.js';
import { newId } from '../../_lib/library.js';

async function owner(env, request) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const user = await currentUser(env, request);
  if (!user) return json({ error: 'unauthorized' }, 401);
  if (!isOwner(env, user)) return json({ error: 'forbidden' }, 403);
  return null;
}

// Owner only: add a subject to a term, or change which store course it points to
export async function onRequestPost({ request, env }) {
  const denied = await owner(env, request);
  if (denied) return denied;
  const parsed = await readJson(request, 2000);
  if (parsed.error) return json({ error: parsed.error }, parsed.error === 'too_large' ? 413 : 400);
  const v = parsed.value;
  const college = String(v.college ?? '').trim().replace(/\s+/g, ' ');
  const name = String(v.name ?? '').trim().replace(/\s+/g, ' ');
  const year = Number(v.year);
  const term = Number(v.term);
  const courseId = String(v.courseId ?? '');
  if (!college || college.length > 80 || !name || name.length > 80) return json({ error: 'bad_request' }, 400);
  if (!Number.isInteger(year) || year < 1 || year > 5 || (term !== 1 && term !== 2)) return json({ error: 'bad_request' }, 400);
  if (courseId) {
    const course = await env.DB.prepare("SELECT id FROM products WHERE id = ? AND kind = 'course'").bind(courseId).first();
    if (!course) return json({ error: 'bad_request' }, 400);
  }
  await env.DB.prepare(
    'INSERT INTO library_subjects (id, college, year, term, name, course_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?) ' +
    'ON CONFLICT (college, year, term, name) DO UPDATE SET course_id = excluded.course_id'
  ).bind(newId(), college, year, term, name, courseId || null, Date.now()).run();
  return json({ ok: true }, 201);
}

// Owner only: remove an empty subject (?id=)
export async function onRequestDelete({ request, env }) {
  const denied = await owner(env, request);
  if (denied) return denied;
  const id = new URL(request.url).searchParams.get('id') || '';
  const subject = await env.DB.prepare('SELECT college, year, term, name FROM library_subjects WHERE id = ?').bind(id).first();
  if (!subject) return json({ error: 'not_found' }, 404);
  const used = await env.DB.prepare(
    'SELECT COUNT(*) AS n FROM library_files WHERE college = ? AND year = ? AND term = ? AND subject = ?'
  ).bind(subject.college, subject.year, subject.term, subject.name).first();
  if (used.n) return json({ error: 'not_empty' }, 409);
  await env.DB.prepare('DELETE FROM library_subjects WHERE id = ?').bind(id).run();
  return json({ ok: true });
}
