import { json, currentUser, tokenFrom, sha256Hex, describeDevice } from '../../_lib/auth.js';

// The signed-in user's own sign-in sessions (devices). Only the owner can see them.
export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const user = await currentUser(env, request);
  if (!user) return json({ error: 'unauthorized' }, 401);

  const token = tokenFrom(request);
  const currentId = token ? (await sha256Hex(token)).slice(0, 16) : null;
  const rows = await env.DB.prepare(
    'SELECT token_hash, user_agent, created_at, last_seen FROM sessions WHERE user_id = ? AND expires_at > ? ORDER BY last_seen DESC'
  )
    .bind(user.id, Date.now())
    .all();

  return json({
    sessions: rows.results.map((r) => ({
      id: r.token_hash.slice(0, 16),
      device: describeDevice(r.user_agent),
      createdAt: r.created_at,
      lastSeen: r.last_seen,
      current: r.token_hash.slice(0, 16) === currentId,
    })),
  });
}
