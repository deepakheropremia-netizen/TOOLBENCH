import { allow, db, guard, readBody } from './_db.js';
import { TOOLS } from './_tools.js';

export default async function handler(req, res) {
  if (!guard(req, res)) return;
  const { tool } = readBody(req);
  if (!TOOLS.has(tool)) return res.status(400).json({ error: 'Unknown tool' });

  if (!(await allow(req, 'track', 100, 600))) return res.status(429).end();
  const r = await db('rpc/count_tool', { body: { tool_name: tool } });
  res.status(r.ok ? 204 : 502).end();
}
