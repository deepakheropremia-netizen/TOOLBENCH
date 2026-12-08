import { sameOrigin } from './_db.js';
import { emptyCookie, endSession } from './_auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST' || !sameOrigin(req)) return res.status(403).end();
  await endSession(req);
  res.setHeader('Set-Cookie', emptyCookie());
  res.status(204).end();
}
