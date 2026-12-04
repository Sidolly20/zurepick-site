import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

// Stable cache key for the runtime assets whose URLs are versioned by build-pages.mjs.
export function computeAssetVersion(root = process.cwd(), files = [
  'render.js', 'teams.js', 'manual.mjs', 'overrides.mjs', 'zp.css', 'zp-fx.js',
  'ticker.js', 'live.js', 'app.js', 'ai-picker.js'
]) {
  const hash = createHash('sha256');
  for (const name of [...files].sort()) {
    const full = path.join(root, name);
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) throw new Error(`Missing cache-version asset: ${name}`);
    hash.update(name).update('\0').update(fs.readFileSync(full)).update('\0');
  }
  return hash.digest('hex').slice(0, 16);
}

export function isIndexableSelfCanonicalHtml(html, filename, site = 'https://zurepick.com') {
  if (typeof html !== 'string' || typeof filename !== 'string' || !filename.endsWith('.html')) return false;
  const robots = html.match(/<meta\s+name=["']robots["']\s+content=["']([^"']*)["']/i)?.[1] ?? '';
  if (/\bnoindex\b/i.test(robots)) return false;
  const canonical = html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i)?.[1];
  if (!canonical) return false;
  try {
    const expected = new URL(filename === 'index.html' ? '/' : `/${filename}`, site);
    const actual = new URL(canonical, site);
    return actual.origin === expected.origin && actual.pathname === expected.pathname && !actual.search && !actual.hash;
  } catch { return false; }
}

export function resolveAssetVersion(root = process.cwd(), files) {
  const assetHash = computeAssetVersion(root, files);
  const manifestPath = path.join(root, 'asset-version.json');
  let manifest = null;
  try { manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); } catch {}
  if (manifest?.assetHash === assetHash && typeof manifest.version === 'string' && manifest.version) return manifest.version;
  let version = assetHash;
  if (!manifest) {
    // One-time migration: retain the currently published cache key when runtime assets are unchanged.
    // This avoids touching every generated HTML file merely to replace a timestamp-based token.
    const index = path.join(root, 'index.html');
    if (fs.existsSync(index)) {
      const html = fs.readFileSync(index, 'utf8');
      const existing = html.match(/zp\.css\?v=([A-Za-z0-9._-]+)/)?.[1];
      if (existing) version = existing;
    }
  }
  fs.writeFileSync(manifestPath, JSON.stringify({ assetHash, version }, null, 2) + '\n');
  return version;
}
