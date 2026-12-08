import { allow, guard, readBody } from './_db.js';
import { login } from './_auth.js';

const SETUP = 'Database not ready. Run supabase.sql and check SUPABASE_URL and SUPABASE_SECRET_KEY.';

export default async function handler(req, res) {
  if (!guard(req, res)) return;
  try {
    // 5 tries in 15 minutes for each visitor
    const allowed = await allow(req, 'login', 5, 900);
    if (allowed === null) return res.status(503).json({ error: SETUP });
    if (!allowed) return res.status(429).json({ error: 'Too many tries. Wait 15 minutes.' });

    const { user = '', password = '' } = readBody(req);
    const cookie = await login(user, password);
    if (cookie === null) return res.status(503).json({ error: SETUP });
    if (!cookie) return res.status(401).json({ error: 'Wrong login ID or password' });
    res.setHeader('Set-Cookie', cookie);
    res.status(200).json({ ok: true });
  } catch (error) {
    console.error('login failed', error.message);
    res.status(503).json({ error: SETUP });
  }
}
