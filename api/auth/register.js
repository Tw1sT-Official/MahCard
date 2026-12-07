import { getDb, ensureSchema, hashPassword, signToken, generateProfileId, setCors } from '../_db.js';

export default async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { email, password, profile } = req.body || {};
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail.includes('@') || !password || password.length < 6) {
      return res.status(400).json({ error: 'Valid email and password (min 6 chars) required.' });
    }

    const sql = getDb();
    await ensureSchema(sql);

    const existing = await sql`SELECT id FROM users WHERE email = ${cleanEmail}`;
    if (existing.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const userId = generateProfileId();
    const pwHash = hashPassword(password);
    const profilePayload = { ...(profile || { n: 'Mah Card User' }), id: userId };

    await sql`INSERT INTO users (id, email, password_hash) VALUES (${userId}, ${cleanEmail}, ${pwHash})`;
    await sql`INSERT INTO profiles (id, profile_data) VALUES (${userId}, ${JSON.stringify(profilePayload)}::jsonb)`;

    const token = signToken(userId, cleanEmail);
    return res.status(201).json({
      token,
      profileId: userId,
      email: cleanEmail,
      profile: profilePayload,
    });
  } catch (err) {
    return res.status(500).json({ error: String(err?.message || err) });
  }
}
