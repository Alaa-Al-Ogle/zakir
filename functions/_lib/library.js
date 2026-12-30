// Shared rules for the lecture library. Not a route.
export const TYPES = ['theory', 'practical', 'ta', 'exams'];
export const CHUNK_BYTES = 512 * 1024; // a D1 row holds at most 2 MB
export const MAX_FILE_BYTES = 8 * 1024 * 1024;
export const MAX_TOTAL_BYTES = 350 * 1024 * 1024; // leave room for accounts and orders (free D1: 500 MB)

export function newId() {
  return [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function readMeta(get) {
  const college = String(get('college') ?? '').trim().replace(/\s+/g, ' ');
  const year = Number(get('year'));
  const term = Number(get('term'));
  const type = String(get('type') ?? '');
  const subject = String(get('subject') ?? '').trim().replace(/\s+/g, ' ');
  const title = String(get('title') ?? '').trim();
  if (!Number.isInteger(year) || year < 1 || year > 5) return null;
  if (term !== 1 && term !== 2) return null;
  if (!TYPES.includes(type)) return null;
  if (!college || college.length > 80) return null;
  if (!subject || subject.length > 80 || !title || title.length > 150) return null;
  return { college, year, term, type, subject, title };
}

export const ROLES = ['summary', 'questions', 'video']; // files attached to a lecture

// Details of the new file. An attachment (?parent=&role=) copies them from its lecture.
export async function placeFor(db, get) {
  const parentId = String(get('parent') ?? '');
  if (!parentId) {
    const meta = readMeta(get);
    return meta ? { meta, parentId: null, role: null } : null;
  }
  const role = String(get('role') ?? '');
  if (!ROLES.includes(role)) return null;
  const lecture = await db.prepare(
    'SELECT college, year, term, subject, type, title FROM library_files WHERE id = ? AND parent_id IS NULL'
  ).bind(parentId).first();
  if (!lecture || lecture.type === 'exams') return null;
  return { meta: lecture, parentId, role };
}

// A lecture has one file per role: a new one replaces the old one
export function removeRole(db, parentId, role) {
  return [
    db.prepare('DELETE FROM library_chunks WHERE file_id IN (SELECT id FROM library_files WHERE parent_id = ? AND role = ?)').bind(parentId, role),
    db.prepare('DELETE FROM library_files WHERE parent_id = ? AND role = ?').bind(parentId, role),
  ];
}
