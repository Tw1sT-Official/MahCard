import { getDb, ensureSchema, hashPassword, signToken, generateProfileId, setCors } from '../_db.js';

export default async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { email, password, inviteCode, profile } = req.body || {};
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanCode = (inviteCode || '').trim().toUpperCase();

    if (!cleanEmail.includes('@') || !password || password.length < 6) {
      return res.status(400).json({ error: 'Valid email and password (min 6 chars) required.' });
    }
    if (!cleanCode) {
      return res.status(403).json({ error: 'A one-time invite code is required to create an account.' });
    }

    const sql = getDb();
    await ensureSchema(sql);

    // Validate one-time invite code (must exist, unused, and not expired)
    const inviteRows = await sql`
      SELECT code, used_by, expires_at, (expires_at IS NOT NULL AND expires_at < NOW()) AS is_expired
      FROM invite_codes
      WHERE code = ${cleanCode}
    `;
    if (inviteRows.length === 0 || inviteRows[0].used_by !== null) {
      return res.status(403).json({ error: 'Invalid or already used invite code.' });
    }
    if (inviteRows[0].is_expired) {
      return res.status(403).json({ error: 'This invite code has expired (codes are valid for 1 hour).' });
    }

    const existing = await sql`SELECT id FROM users WHERE email = ${cleanEmail}`;
    if (existing.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const userId = generateProfileId();
    const pwHash = hashPassword(password);
    const profilePayload = { ...(profile || { n: 'Mah Card User' }), id: userId };

    // Atomically mark invite code used (guards against race conditions & expiry)
    const claimed = await sql`
      UPDATE invite_codes
      SET used_by = ${userId}, used_at = NOW()
      WHERE code = ${cleanCode}
        AND used_by IS NULL
        AND (expires_at IS NULL OR expires_at > NOW())
      RETURNING code
    `;
    if (claimed.length === 0) {
      return res.status(403).json({ error: 'Invite code was already claimed or expired.' });
    }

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
