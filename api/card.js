import { getDb, ensureSchema } from './_db.js';

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const THEMES = {
  obsidian_gold: { bg1: '#0e1015', bg2: '#1a1710', page: '#07090d', accent: '#d4af37', text: '#f8f5ec', muted: '#b5a98c' },
  carbon_crimson: { bg1: '#0c0d11', bg2: '#1e0d12', page: '#07070a', accent: '#ff1744', text: '#ffffff', muted: '#b0bec5' },
  midnight_platinum: { bg1: '#0a0f1a', bg2: '#182234', page: '#060911', accent: '#e0e6ed', text: '#ffffff', muted: '#94a3b8' },
  emerald_vault: { bg1: '#071410', bg2: '#0e241c', page: '#040c09', accent: '#10b981', text: '#ecfdf5', muted: '#86efac' },
  royal_sapphire: { bg1: '#081022', bg2: '#132448', page: '#050a16', accent: '#38bdf8', text: '#f0f9ff', muted: '#93c5fd' },
  ivory_silk: { bg1: '#f7f4ec', bg2: '#eae3d2', page: '#e2dac6', accent: '#8c6d1f', text: '#171717', muted: '#525252' },
};

export default async function handler(req, res) {
  try {
    const id = (req.query?.id || '').toString().trim();
    if (!id) return res.status(400).send('Missing card ID');

    const sql = getDb();
    await ensureSchema(sql);
    const rows = await sql`SELECT profile_data FROM profiles WHERE id = ${id}`;
    if (rows.length === 0) {
      return res.status(404).send(`<!doctype html><html><body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#07090d;color:#f8f5ec;font-family:monospace;text-align:center;padding:24px"><div><h2 style="color:#d4af37">MAH CARD NOT FOUND</h2><p style="color:#999">No profile exists for ID: ${esc(id)}</p><a href="/" style="color:#d4af37">← Back to Mah Card</a></div></body></html>`);
    }

    const p = rows[0].profile_data || {};
    const th = THEMES[p.th] || THEMES.obsidian_gold;
    const name = esc(p.n || 'Mah Card');
    const mono = esc(p.m || (p.n || 'MC').slice(0, 2).toUpperCase());
    const role = esc([p.t, p.c].filter(Boolean).join(' • '));
    const bio = esc(p.b || '');
    const links = Array.isArray(p.l) ? p.l : [];

    const linksHtml = links.length
      ? links
          .map((l) => {
            const rawUrl = (l.u || '').trim();
            const href = esc(rawUrl.startsWith('http://') || rawUrl.startsWith('https://') ? rawUrl : `https://${rawUrl}`);
            const label = esc(l.l || l.p || 'Link');
            const plat = esc((l.p || 'link').toUpperCase());
            return `<a class="link-card" href="${href}" target="_blank" rel="noopener">
              <div class="link-meta">
                <span class="link-plat">${plat}</span>
                <span class="link-label">${label}</span>
              </div>
              <span class="link-arrow">↗</span>
            </a>`;
          })
          .join('')
      : `<div class="empty-links">No public links added yet.</div>`;

    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${name} — Mah Card</title>
<style>
  :root {
    --page: ${th.page};
    --bg1: ${th.bg1};
    --bg2: ${th.bg2};
    --accent: ${th.accent};
    --text: ${th.text};
    --muted: ${th.muted};
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%;
    min-height: 100vh;
    background: var(--page);
    color: var(--text);
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    display: flex;
    flex-direction: column;
  }
  .topbar {
    width: 100%;
    padding: 16px clamp(18px, 4vw, 56px);
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-bottom: 1px solid rgba(128,128,128,0.18);
  }
  .brand {
    text-decoration: none;
    color: var(--text);
    font-weight: 900;
    letter-spacing: 2.5px;
    font-size: 14px;
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .brand-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--accent);
  }
  .copy-btn {
    background: transparent;
    border: 1.5px solid var(--accent);
    color: var(--accent);
    padding: 8px 14px;
    border-radius: 999px;
    font-family: inherit;
    font-size: 11px;
    font-weight: 800;
    cursor: pointer;
  }
  .shell {
    flex: 1;
    width: 100%;
    padding: clamp(20px, 4vw, 56px);
    display: flex;
    align-items: stretch;
  }
  .card {
    width: 100%;
    background: linear-gradient(135deg, var(--bg1), var(--bg2));
    border: 1.5px solid var(--accent);
    border-radius: 24px;
    padding: clamp(24px, 4vw, 52px);
    box-shadow: 0 24px 70px rgba(0, 0, 0, 0.35);
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr);
    gap: clamp(24px, 4vw, 56px);
    align-content: center;
    position: relative;
    overflow: hidden;
  }
  .card::before {
    content: "";
    position: absolute;
    inset: 0 0 auto 0;
    height: 4px;
    background: linear-gradient(90deg, transparent, var(--accent), transparent);
  }
  .identity {
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .top {
    display: flex;
    align-items: center;
    gap: 18px;
    margin-bottom: 20px;
  }
  .mono {
    width: clamp(64px, 7vw, 84px);
    height: clamp(64px, 7vw, 84px);
    flex-shrink: 0;
    border-radius: 20px;
    border: 2px solid var(--accent);
    background: color-mix(in srgb, var(--accent) 14%, transparent);
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--accent);
    font-weight: 900;
    font-size: clamp(24px, 3vw, 32px);
    letter-spacing: 1.5px;
  }
  h1 {
    font-size: clamp(26px, 3.6vw, 44px);
    line-height: 1.1;
    font-weight: 900;
  }
  .role {
    color: var(--accent);
    font-size: clamp(12px, 1.4vw, 15px);
    font-weight: 700;
    margin-top: 6px;
  }
  .bio {
    color: var(--muted);
    font-size: clamp(13px, 1.4vw, 16px);
    line-height: 1.65;
    margin-bottom: 24px;
    max-width: 54ch;
  }
  .contacts {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding-top: 18px;
    border-top: 1px solid color-mix(in srgb, var(--accent) 25%, transparent);
  }
  .contact-row {
    font-size: 13px;
    color: var(--muted);
    display: flex;
    align-items: center;
    gap: 10px;
    word-break: break-word;
  }
  .contact-row a {
    color: var(--text);
    text-decoration: none;
    border-bottom: 1px dashed var(--accent);
  }
  .links-pane {
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .section-label {
    font-size: 11px;
    letter-spacing: 2px;
    color: var(--accent);
    font-weight: 800;
    margin-bottom: 14px;
  }
  .links-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 12px;
  }
  .link-card {
    text-decoration: none;
    color: var(--text);
    background: color-mix(in srgb, var(--accent) 10%, transparent);
    border: 1.5px solid color-mix(in srgb, var(--accent) 42%, transparent);
    border-radius: 14px;
    padding: 16px 18px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    transition: transform 0.15s ease, border-color 0.15s ease;
  }
  .link-card:hover {
    transform: translateY(-2px);
    border-color: var(--accent);
  }
  .link-meta { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
  .link-plat { font-size: 10px; color: var(--accent); font-weight: 800; letter-spacing: 1px; }
  .link-label { font-size: 14px; font-weight: 800; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .link-arrow { font-size: 18px; color: var(--accent); font-weight: 900; }
  .empty-links { color: var(--muted); font-size: 13px; }
  footer {
    width: 100%;
    padding: 14px clamp(18px, 4vw, 56px);
    font-size: 10px;
    color: var(--muted);
    opacity: 0.7;
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
  }
  @media (max-width: 860px) {
    .shell { padding: 14px; }
    .card {
      grid-template-columns: 1fr;
      padding: 24px 20px;
      border-radius: 20px;
      align-content: start;
    }
    .links-grid { grid-template-columns: 1fr; }
  }
</style>
</head>
<body>
  <div class="topbar">
    <a class="brand" href="/"><span class="brand-dot"></span>MAH CARD</a>
    <button class="copy-btn" onclick="navigator.clipboard.writeText(window.location.href); this.textContent='COPIED!'; setTimeout(()=>this.textContent='SHARE LINK',1500);">SHARE LINK</button>
  </div>

  <div class="shell">
    <div class="card">
      <div class="identity">
        <div class="top">
          <div class="mono">${mono}</div>
          <div>
            <h1>${name}</h1>
            ${role ? `<div class="role">${role}</div>` : ''}
          </div>
        </div>
        ${bio ? `<p class="bio">${bio}</p>` : ''}
        ${
          p.e || p.p || p.loc
            ? `<div class="contacts">
                ${p.e ? `<div class="contact-row"><strong style="color:var(--accent)">EMAIL</strong> <a href="mailto:${esc(p.e)}">${esc(p.e)}</a></div>` : ''}
                ${p.p ? `<div class="contact-row"><strong style="color:var(--accent)">PHONE</strong> <a href="tel:${esc(p.p)}">${esc(p.p)}</a></div>` : ''}
                ${p.loc ? `<div class="contact-row"><strong style="color:var(--accent)">LOCATION</strong> <span>${esc(p.loc)}</span></div>` : ''}
              </div>`
            : ''
        }
      </div>

      <div class="links-pane">
        <div class="section-label">PERSONAL LINKS</div>
        <div class="links-grid">${linksHtml}</div>
      </div>
    </div>
  </div>

  <footer>
    <span>CARD ID: ${esc(id)}</span>
    <span>POWERED BY MAH CARD</span>
  </footer>
</body>
</html>`;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(html);
  } catch (err) {
    return res.status(500).send(String(err?.message || err));
  }
}
