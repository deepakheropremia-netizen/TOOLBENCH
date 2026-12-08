import { ready } from './_db.js';
import { readAds } from './_ads.js';

// Served at /ads.txt (see vercel.json)
export default async function handler(req, res) {
  const { client } = ready() ? await readAds() : {};
  if (!client) return res.status(404).end();
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.status(200).end(`google.com, ${client.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`);
}
