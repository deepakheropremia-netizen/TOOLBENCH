import { db, guard, readBody, ready } from './_db.js';
import { loggedIn } from './_auth.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!(await loggedIn(req))) return res.status(401).json({ error: 'Log in first' });

  if (req.method === 'GET') {
    if (!ready()) return res.status(503).json({ error: 'Database is not set up' });
    const [m, u] = await Promise.all([
      db('feedback?select=id,message,email,created_at&order=id.desc&limit=100', { method: 'GET' }),
      db('tool_usage?select=tool,uses&order=uses.desc', { method: 'GET' }),
    ]);
    if (!m.ok || !u.ok) return res.status(502).json({ error: 'Could not read the database' });
    return res.status(200).json({ messages: await m.json(), usage: await u.json() });
  }

  if (!guard(req, res, 'DELETE')) return;
  const id = Number(readBody(req).id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Bad id' });
  const r = await db(`feedback?id=eq.${id}`, { method: 'DELETE' });
  res.status(r.ok ? 204 : 502).end();
}
