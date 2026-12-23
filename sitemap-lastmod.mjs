// Honest sitemap dates: a page's <lastmod> only moves forward when the page's content really changed.
// A fingerprint of every page is kept in data/sitemap-lastmod.json (committed with the site) and compared on each build.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const LASTMOD_STORE = 'data/sitemap-lastmod.json';

export function applyHonestLastmod(root = process.cwd()) {
  const smPath = path.join(root, 'sitemap.xml'), storePath = path.join(root, LASTMOD_STORE);
  let sm = fs.readFileSync(smPath, 'utf8'), store = {};
  try { store = JSON.parse(fs.readFileSync(storePath, 'utf8')); } catch { store = {}; }
  const next = {}; let kept = 0, moved = 0, fresh = 0; const removed = [];
  sm = sm.replace(/<url><loc>([^<]*)<\/loc><lastmod>([^<]*)<\/lastmod><\/url>/g, (m, loc, built) => {
    const file = loc.replace(/^https?:\/\/[^/]+\/?/, '') || 'index.html', fp = path.join(root, file);
    // Dead or non-indexable entries are removed, never kept: a sitemap must list only live, indexable pages.
    if (!fs.existsSync(fp)) { removed.push(file); return ''; }
    if (/<meta\s+name="robots"[^>]*noindex/i.test(fs.readFileSync(fp, 'utf8'))) { removed.push(file); return ''; }
    // ignore the per-build asset version (?v=abc123) so a rebuild alone does not count as a change
    const text = fs.readFileSync(fp, 'utf8').replace(/\?v=[0-9a-f]+/gi, '');
    const h = crypto.createHash('sha1').update(text).digest('hex').slice(0, 16), prev = store[file];
    let d = built;
    if (prev && prev.h === h) { d = prev.d; kept++; } else if (prev) moved++; else fresh++;
    next[file] = { h, d };
    return `<url><loc>${loc}</loc><lastmod>${d}</lastmod></url>`;
  });
  fs.mkdirSync(path.dirname(storePath), { recursive: true });
  fs.writeFileSync(storePath, JSON.stringify(next));
  fs.writeFileSync(smPath, sm);
  return { kept, moved, fresh, removed };
}
