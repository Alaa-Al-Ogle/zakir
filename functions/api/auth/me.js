import { json, currentUser, isOwner } from '../../_lib/auth.js';

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ error: 'server' }, 500);
  const user = await currentUser(env, request);
  if (!user) return json({ error: 'unauthorized' }, 401);
  return json({ user: { email: user.email, name: user.name, isOwner: isOwner(env, user) } });
}
