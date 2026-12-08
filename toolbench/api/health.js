import { ready } from './_db.js';

export default function handler(req, res) {
  res.status(200).json({ ok: true, database: ready() ? 'configured' : 'not configured' });
}
