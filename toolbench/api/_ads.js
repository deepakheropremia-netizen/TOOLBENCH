import { db } from './_db.js';

export async function readAds() {
  const r = await db('site_settings?key=eq.ads&select=value', { method: 'GET' });
  const rows = r.ok ? await r.json() : [];
  return rows[0]?.value || { mode: 'off' };
}

// Only plain values are accepted. Pasted HTML or scripts are never stored or shown.
export function cleanAds(input) {
  const text = (v, max) => String(v || '').trim().slice(0, max);
  const ads = {
    mode: ['off', 'banner', 'adsense'].includes(input.mode) ? input.mode : 'off',
    image: String(input.image || ''),
    link: text(input.link, 500),
    alt: text(input.alt, 120),
    client: text(input.client, 30),
    slot: text(input.slot, 20),
  };
  if (ads.image && (ads.image.length > 280000 || !/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(ads.image)))
    return { error: 'Banner must be a PNG, JPG, WebP or GIF under 200 KB' };
  if (ads.link && !/^https:\/\/[^\s]+$/.test(ads.link)) return { error: 'Link must start with https://' };
  if (ads.client && !/^ca-pub-\d{16}$/.test(ads.client)) return { error: 'Publisher ID looks like ca-pub- followed by 16 digits' };
  if (ads.slot && !/^\d{6,20}$/.test(ads.slot)) return { error: 'Ad slot ID is digits only' };
  if (ads.mode === 'banner' && !(ads.image && ads.link && ads.alt)) return { error: 'A banner needs an image, a link and a short description' };
  if (ads.mode === 'adsense' && !(ads.client && ads.slot)) return { error: 'AdSense needs the publisher ID and ad slot ID' };
  return { ads };
}
