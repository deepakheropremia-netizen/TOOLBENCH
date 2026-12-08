import { allow, guard, readBody } from './_db.js';
import { checkLogin, configured, cookie } from './_auth.js';

export default async function handler(req, res) {
  if (!guard(req, res)) return;
  if (!configured()) return res.status(503).json({ error: 'Admin login is not set up' });
  // 5 tries in 15 minutes for each visitor
  if (!(await allow(req, 'login', 5, 900))) return res.status(429).json({ error: 'Too many tries. Wait 15 minutes.' });

  const { user = '', password = '' } = readBody(req);
  if (!checkLogin(user, password)) return res.status(401).json({ error: 'Wrong login ID or password' });
  res.setHeader('Set-Cookie', cookie(true));
  res.status(200).json({ ok: true });
}
