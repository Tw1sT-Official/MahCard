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
        SELECT code, used_by, used_at, created_at, expires_at,
               (used_by IS NULL AND expires_at IS NOT NULL AND expires_at < NOW()) AS is_expired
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
        await sql`
          INSERT INTO invite_codes (code, expires_at)
          VALUES (${code}, NOW() + INTERVAL '1 hour')
          ON CONFLICT DO NOTHING
        `;
        created.push(code);
      }
      return res.status(201).json({ created, expiresInMinutes: 60 });
    }

    if (req.method === 'DELETE') {
      const targetCode = (req.body?.code || req.query?.code || '').toString().trim().toUpperCase();
      if (!targetCode) {
        return res.status(400).json({ error: 'Missing invite code to revoke.' });
      }
      const deleted = await sql`
        DELETE FROM invite_codes
        WHERE code = ${targetCode} AND used_by IS NULL
        RETURNING code
      `;
      if (deleted.length === 0) {
        return res.status(404).json({ error: 'Code not found or already claimed.' });
      }
      return res.status(200).json({ revoked: targetCode });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ error: String(err?.message || err) });
  }
}
