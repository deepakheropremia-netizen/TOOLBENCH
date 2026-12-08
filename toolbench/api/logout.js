import { sameOrigin } from './_db.js';
import { cookie } from './_auth.js';

export default function handler(req, res) {
  if (req.method !== 'POST' || !sameOrigin(req)) return res.status(403).end();
  res.setHeader('Set-Cookie', cookie(false));
  res.status(204).end();
}
