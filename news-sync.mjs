// Usage: node news-sync.mjs   (run daily). Reads data/news-feeds.json (a list of { "name", "url" }),
// keeps headlines that name one of the teams in data/team-aliases.json, and writes them into data/team-news.json.
import fs from 'node:fs';
import path from 'node:path';
import { parseFeed } from './news-feeds.mjs';
import { buildAliases } from './build-aliases.mjs';

const root = process.cwd();
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(root, f), 'utf8')); } catch { return d; } };
const feeds = read('data/news-feeds.json', []).filter((f) => f && f.enabled === true && f.url);  // only feeds switched on by hand
// Runs at most every 6 hours even though the workflow ticks every 10 minutes.
const stamp = read('data/news-sync.json', { last: 0 });
if (Date.now() - stamp.last < 6 * 3600000) { console.log('news sync: ran recently, skipping'); process.exit(0); }
fs.writeFileSync(path.join(root, 'data/news-sync.json'), JSON.stringify({ last: Date.now() }, null, 2));
const aliases = buildAliases(root);   // team names from our own tables and matches, plus data/team-aliases-manual.json
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const KEEP = 14;

const hits = [];
for (const f of feeds) {
  try {
    const res = await fetch(f.url, { headers: { 'User-Agent': 'ZurePick news reader' } });
    if (!res.ok) { console.log(`${f.name}: HTTP ${res.status}, skipped`); continue; }
    const items = parseFeed(await res.text(), f.name);
    for (const it of items) {
      const t = ' ' + norm(it.title) + ' ';
      for (const [team, names] of Object.entries(aliases)) {
        // Ignore very short names (e.g. "Real"), which would match unrelated headlines.
        if (names.some((n) => norm(n).length >= 5 && t.includes(' ' + norm(n) + ' '))) hits.push({ team, date: it.date, kind: 'other', text: it.title, source: it.source });
      }
    }
  } catch (e) { console.log(`${f.name}: ${e.message}, skipped`); }
}
const cutoff = Date.now() - KEEP * 86400000;
const seen = new Set();
const kept = hits.filter((x) => new Date(x.date).getTime() >= cutoff)
  .filter((x) => { const k = x.team + x.text; if (seen.has(k)) return false; seen.add(k); return true; });
const existing = read('data/team-news.json', []).filter((x) => x && x.kind !== 'other' || !x.url);
fs.writeFileSync(path.join(root, 'data/team-news.json'), JSON.stringify([...existing, ...kept], null, 2));
console.log(`headlines matched: ${kept.length} from ${feeds.length} feed(s)`);
