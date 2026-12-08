// Files starting with "_" are not turned into API routes by Vercel.
import { createHmac } from 'node:crypto';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;

export const ready = () => Boolean(url && key);

export function db(path, { method = 'POST', body, upsert, returns } = {}) {
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  if (method !== 'GET') headers.Prefer = 'return=minimal';
  if (upsert) headers.Prefer = 'resolution=merge-duplicates,return=minimal';
  // Older service_role keys are JWTs and also need the Authorization header.
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
  if (returns || path.startsWith('rpc/hit')) delete headers.Prefer;
  return fetch(`${url}/rest/v1/${path}`, { method, headers, body: body && JSON.stringify(body) });
}

// Counts requests per visitor in the database. Returns false when over the limit,
// and null when the check itself fails.
export async function allow(req, name, max, seconds) {
  // Vercel sets x-real-ip itself, so a visitor cannot fake it there.
  const ip = req.headers['x-real-ip'] || 'unknown';
  const who = createHmac('sha256', key).update(String(ip)).digest('hex');
  const r = await db('rpc/hit', { body: { bucket: `${name}:${who}`, max_hits: max, window_seconds: seconds } });
  return r.ok ? (await r.json()) === true : null;
}

export function sameOrigin(req) {
  try { return new URL(req.headers.origin).host === req.headers.host; } catch { return false; }
}

// Common checks for every request that changes something.
export function guard(req, res, method = 'POST') {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== method) {
    res.setHeader('Allow', method);
    res.status(405).json({ error: `Use ${method}` });
    return false;
  }
  if (!sameOrigin(req)) {
    res.status(403).json({ error: 'Not allowed' });
    return false;
  }
  if (!ready()) {
    res.status(503).json({ error: 'Database is not set up' });
    return false;
  }
  return true;
}

export function readBody(req) {
  try { return (typeof req.body === 'object' && req.body) || {}; } catch { return {}; }
}
