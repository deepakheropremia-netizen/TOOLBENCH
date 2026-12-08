import { db, guard, readBody, ready } from './_db.js';
import { loggedIn } from './_auth.js';
import { readAds, cleanAds } from './_ads.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    if (!ready()) return res.status(200).json({ mode: 'off' });
    const ads = await readAds();
    // The admin sees every saved field, visitors only what the active ad needs.
    if (await loggedIn(req)) return res.status(200).json(ads);
    const { mode, image, link, alt, client, slot } = ads;
    if (mode === 'banner') return res.status(200).json({ mode, image, link, alt });
    if (mode === 'adsense') return res.status(200).json({ mode, client, slot });
    return res.status(200).json({ mode: 'off' });
  }

  if (!(await loggedIn(req))) return res.status(401).json({ error: 'Log in first' });
  if (!guard(req, res, 'PUT')) return;
  const { ads, error } = cleanAds(readBody(req));
  if (error) return res.status(400).json({ error });
  const r = await db('site_settings?on_conflict=key', { body: { key: 'ads', value: ads }, upsert: true });
  if (!r.ok) return res.status(502).json({ error: 'Could not save. Run the new supabase.sql.' });
  res.status(200).json({ ok: true });
}
