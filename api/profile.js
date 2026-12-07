import { getDb, ensureSchema, verifyToken, setCors } from './_db.js';

export default async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const sql = getDb();
    await ensureSchema(sql);

    // Public read by profile ID (used when someone scans a live QR)
    if (req.method === 'GET') {
      const id = (req.query?.id || '').toString().trim();
      if (!id) return res.status(400).json({ error: 'Missing id' });
      const rows = await sql`SELECT profile_data FROM profiles WHERE id = ${id}`;
      if (rows.length === 0) return res.status(404).json({ error: 'Profile not found' });
      return res.status(200).json({ profile: rows[0].profile_data });
    }

    // Authenticated upsert (owner updates their card + bookmarks)
    if (req.method === 'PUT') {
      const session = verifyToken(req.headers.authorization);
      if (!session?.uid) return res.status(401).json({ error: 'Unauthorized' });

      const { profile, bookmarks } = req.body || {};
      if (!profile || typeof profile !== 'object') {
        return res.status(400).json({ error: 'Missing profile object' });
      }
      const cleanProfile = { ...profile, id: session.uid };
      const cleanBookmarks = Array.isArray(bookmarks) ? bookmarks : [];

      await sql`
        INSERT INTO profiles (id, profile_data, bookmarks_data, updated_at)
        VALUES (${session.uid}, ${JSON.stringify(cleanProfile)}::jsonb, ${JSON.stringify(cleanBookmarks)}::jsonb, NOW())
        ON CONFLICT (id) DO UPDATE SET
          profile_data = EXCLUDED.profile_data,
          bookmarks_data = EXCLUDED.bookmarks_data,
          updated_at = NOW()
      `;
      return res.status(200).json({ ok: true, profileId: session.uid });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ error: String(err?.message || err) });
  }
}
