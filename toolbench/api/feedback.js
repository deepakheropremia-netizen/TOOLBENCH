import { allow, db, guard, readBody } from './_db.js';

export default async function handler(req, res) {
  if (!guard(req, res)) return;
  const body = readBody(req);

  // Hidden field that people never see. Bots tend to fill it.
  if (body.website) return res.status(200).json({ ok: true });

  const message = String(body.message || '').trim();
  const email = String(body.email || '').trim();
  if (message.length < 5 || message.length > 1000) return res.status(400).json({ error: 'Message must be 5 to 1000 characters' });
  if (email && (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return res.status(400).json({ error: 'Email looks wrong' });

  if (!(await allow(req, 'feedback', 5, 3600))) return res.status(429).json({ error: 'Too many messages. Try later.' });

  const r = await db('feedback', { body: { message, email: email || null } });
  if (!r.ok) {
    console.error('feedback insert failed', r.status);
    return res.status(502).json({ error: 'Could not save' });
  }
  res.status(200).json({ ok: true });
}
