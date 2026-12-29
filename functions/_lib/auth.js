// Shared helpers for the API. Not a route: it exports no onRequest* handler.
const enc = new TextEncoder();

export const PBKDF2_ITERATIONS = 100000; // the Workers runtime's maximum
const SESSION_DAYS = 30;
export const MAX_DATA_CHARS = 900000;

export function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
  });
}

export async function readJson(request, maxChars) {
  if (!(request.headers.get('content-type') || '').includes('application/json')) return { error: 'bad_request' };
  const text = await request.text();
  if (text.length > maxChars) return { error: 'too_large' };
  try {
    const value = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value) ? { value } : { error: 'bad_request' };
  } catch (e) {
    return { error: 'bad_request' };
  }
}

const toB64 = (bytes) => btoa(String.fromCharCode(...bytes));
const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function derive(password, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, key, 256);
  return toB64(new Uint8Array(bits));
}

export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { hash: await derive(password, salt, PBKDF2_ITERATIONS), salt: toB64(salt), iterations: PBKDF2_ITERATIONS };
}

export async function verifyPassword(password, row) {
  const got = await derive(password, fromB64(row.salt), row.iterations);
  if (got.length !== row.pass_hash.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ row.pass_hash.charCodeAt(i);
  return diff === 0;
}

const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function sha256Hex(text) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(text))));
}

export function sessionCookie(token) {
  return `zk_session=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`;
}

export function clearSessionCookie() {
  return 'zk_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0';
}

export function tokenFrom(request) {
  const m = (request.headers.get('cookie') || '').match(/(?:^|;\s*)zk_session=([0-9a-f]{64})(?:;|$)/);
  return m ? m[1] : null;
}

export async function createSession(db, userId, request) {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const now = Date.now();
  const ua = (request && request.headers.get('user-agent')) || '';
  await db
    .prepare('INSERT INTO sessions (token_hash, user_id, expires_at, user_agent, created_at, last_seen) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(await sha256Hex(token), userId, now + SESSION_DAYS * 86400000, ua.slice(0, 300), now, now)
    .run();
  return token;
}

// Short label for the device list, e.g. "Chrome · Android"
export function describeDevice(ua) {
  if (!ua) return 'Unknown device';
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows'
    : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Unknown OS';
  return browser + ' · ' + os;
}

export function tokenValue(request) {
  return tokenFrom(request);
}

export async function deleteSession(db, request) {
  const token = tokenFrom(request);
  if (token) await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256Hex(token)).run();
}

export async function currentUser(env, request) {
  const token = tokenFrom(request);
  if (!token) return null;
  return env.DB.prepare(
    'SELECT u.id, u.email, u.name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?'
  )
    .bind(await sha256Hex(token), Date.now())
    .first();
}

// The one owner account (env.OWNER_EMAIL) may manage products and approve orders.
export function isOwner(env, user) {
  return !!(user && env.OWNER_EMAIL && user.email.toLowerCase() === String(env.OWNER_EMAIL).toLowerCase());
}

// Activation code the owner gives a buyer: 10 characters, no look-alike letters (I, O) or digits (0, 1)
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function newActivationCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return [...bytes].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}
