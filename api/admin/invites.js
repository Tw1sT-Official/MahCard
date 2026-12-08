import { getDb, ensureSchema, generateInviteCode, setCors } from '../_db.js';

export default async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();

  const expectedKey = (process.env.ADMIN_KEY || '').trim();
  if (!expectedKey) {
    return res.status(503).json({
      error: 'ADMIN_KEY is not configured yet in Vercel Environment Variables.',
    });
  }

  const providedKey = (req.headers['x-admin-key'] || '').toString().trim();
  if (!providedKey || providedKey !== expectedKey) {
    return res.status(401).json({ error: 'Invalid admin key.' });
  }

  try {
    const sql = getDb();
    await ensureSchema(sql);

    if (req.method === 'GET') {
      const rows = await sql`
        SELECT code, used_by, used_at, created_at
        FROM invite_codes
        ORDER BY created_at DESC
        LIMIT 100
      `;
      return res.status(200).json({ invites: rows });
    }

    if (req.method === 'POST') {
      const rawCount = Number(req.body?.count || 1);
      const count = Math.max(1, Math.min(10, Number.isFinite(rawCount) ? rawCount : 1));
      const created = [];
      for (let i = 0; i < count; i++) {
        const code = generateInviteCode();
        await sql`INSERT INTO invite_codes (code) VALUES (${code}) ON CONFLICT DO NOTHING`;
        created.push(code);
      }
      return res.status(201).json({ created });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ error: String(err?.message || err) });
  }
}
