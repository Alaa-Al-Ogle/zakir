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
