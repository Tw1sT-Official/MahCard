import { getDb, ensureSchema } from './_db.js';

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default async function handler(req, res) {
  try {
    const id = (req.query?.id || '').toString().trim();
    if (!id) return res.status(400).send('Missing card ID');

    const sql = getDb();
    await ensureSchema(sql);
    const rows = await sql`SELECT profile_data FROM profiles WHERE id = ${id}`;
    if (rows.length === 0) return res.status(404).send('Mah Card not found');

    const p = rows[0].profile_data || {};
    const name = esc(p.n || 'Mah Card');
    const mono = esc(p.m || (p.n || 'MC').slice(0, 2).toUpperCase());
    const role = esc([p.t, p.c].filter(Boolean).join(' • '));
    const bio = esc(p.b || '');
    const links = Array.isArray(p.l) ? p.l : [];

    const linksHtml = links
      .map((l) => {
        const href = esc((l.u || '').startsWith('http') ? l.u : `https://${l.u || ''}`);
        const label = esc(l.l || l.p || 'Link');
        return `<a class="pill" href="${href}" target="_blank" rel="noopener">${label} ↗</a>`;
      })
      .join('');

    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${name} — Mah Card</title>
<style>
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#07090d;color:#f8f5ec;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;padding:20px}
  .card{width:100%;max-width:420px;background:linear-gradient(135deg,#0e1015,#1a1710);border:1.5px solid #d4af37;border-radius:20px;padding:24px;box-shadow:0 20px 50px rgba(212,175,55,.16)}
  .top{display:flex;align-items:center;gap:14px}
  .mono{width:54px;height:54px;border-radius:14px;border:1.5px solid #d4af37;background:rgba(212,175,55,.12);display:flex;align-items:center;justify-content:center;color:#d4af37;font-weight:900;font-size:20px}
  h1{margin:0;font-size:20px}
  .role{color:#d4af37;font-size:12px;margin-top:3px}
  .bio{color:#b5a98c;font-size:13px;line-height:1.5;margin:16px 0}
  .meta{color:#b5a98c;font-size:12px;margin:6px 0}
  .links{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}
  .pill{text-decoration:none;color:#f8f5ec;background:rgba(212,175,55,.12);border:1px solid rgba(212,175,55,.4);padding:8px 12px;border-radius:10px;font-size:12px;font-weight:700}
  .foot{margin-top:18px;font-size:10px;color:#777;text-align:right}
</style>
</head>
<body>
  <div class="card">
    <div class="top">
      <div class="mono">${mono}</div>
      <div>
        <h1>${name}</h1>
        ${role ? `<div class="role">${role}</div>` : ''}
      </div>
    </div>
    ${bio ? `<div class="bio">${bio}</div>` : ''}
    ${p.e ? `<div class="meta">Email: <a style="color:#d4af37" href="mailto:${esc(p.e)}">${esc(p.e)}</a></div>` : ''}
    ${p.p ? `<div class="meta">Phone: <a style="color:#d4af37" href="tel:${esc(p.p)}">${esc(p.p)}</a></div>` : ''}
    ${p.loc ? `<div class="meta">Location: ${esc(p.loc)}</div>` : ''}
    <div class="links">${linksHtml}</div>
    <div class="foot">POWERED BY MAH CARD</div>
  </div>
</body>
</html>`;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(html);
  } catch (err) {
    return res.status(500).send(String(err?.message || err));
  }
}
