import { json, deleteSession, clearSessionCookie } from '../../_lib/auth.js';

export async function onRequestPost({ request, env }) {
  if (env.DB) await deleteSession(env.DB, request);
  return json({ ok: true }, 200, { 'set-cookie': clearSessionCookie() });
}
