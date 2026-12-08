import { createHash, randomBytes } from 'node:crypto';
import { db, ready } from './_db.js';

// Admin accounts and sessions live in Supabase (see supabase.sql).
const NAME = '__Host-admin';
export const HOURS = 2;

// Only a fingerprint of the session token is stored in the database.
const fingerprint = (token) => createHash('sha256').update(token).digest('hex');

const tokenFrom = (req) =>
  String(req.headers.cookie || '').split(';').map((c) => c.trim())
    .find((c) => c.startsWith(`${NAME}=`))?.slice(NAME.length + 1) || '';

const cookie = (value, seconds) => `${NAME}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${seconds}`;
export const emptyCookie = () => cookie('', 0);

// Returns a cookie on success, '' for wrong details, null if the database is not ready.
export async function login(user, password) {
  const token = randomBytes(32).toString('base64url');
  const r = await db('rpc/admin_login', {
    body: { name: String(user).slice(0, 100), pass: String(password).slice(0, 200), session_hash: fingerprint(token) },
    returns: true,
  });
  if (!r.ok) return null;
  return (await r.json()) === true ? cookie(token, HOURS * 3600) : '';
}

export async function loggedIn(req) {
  const token = tokenFrom(req);
  if (!token || !ready()) return false;
  const now = new Date().toISOString();
  const r = await db(`admin_sessions?token_hash=eq.${fingerprint(token)}&expires_at=gt.${now}&select=username`, { method: 'GET' });
  return r.ok && (await r.json()).length === 1;
}

export async function endSession(req) {
  const token = tokenFrom(req);
  if (token && ready()) await db(`admin_sessions?token_hash=eq.${fingerprint(token)}`, { method: 'DELETE' });
}
