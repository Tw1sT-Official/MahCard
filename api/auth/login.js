import { getDb, ensureSchema, verifyPassword, signToken, setCors } from '../_db.js';

export default async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { email, password } = req.body || {};
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail || !password) {
      return res.status(400).json({ error: 'Email and password required.' });
    }

    const sql = getDb();
    await ensureSchema(sql);

    const rows = await sql`SELECT id, email, password_hash FROM users WHERE email = ${cleanEmail}`;
    if (rows.length === 0 || !verifyPassword(password, rows[0].password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = rows[0];
    const profRows = await sql`SELECT profile_data, bookmarks_data FROM profiles WHERE id = ${user.id}`;
    const token = signToken(user.id, user.email);

    return res.status(200).json({
      token,
      profileId: user.id,
      email: user.email,
      profile: profRows[0]?.profile_data || null,
      bookmarks: profRows[0]?.bookmarks_data || [],
    });
  } catch (err) {
    return res.status(500).json({ error: String(err?.message || err) });
  }
}
