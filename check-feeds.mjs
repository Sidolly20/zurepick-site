// Usage: node check-feeds.mjs
// Tests every feed in data/news-feeds.json, enabled or not. For each one it reports whether it responds,
// how many headlines it has, how many are recent, and how many name one of our teams. Changes nothing.
import fs from 'node:fs';
import path from 'node:path';
import { parseFeed } from './news-feeds.mjs';
import { buildAliases } from './build-aliases.mjs';

const feeds = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data/news-feeds.json'), 'utf8'));
const aliases = buildAliases();
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const names = Object.values(aliases).flat().filter((n) => norm(n).length >= 5).map((n) => ' ' + norm(n) + ' ');
const cutoff = Date.now() - 14 * 86400000;

for (const f of feeds) {
  process.stdout.write(`${f.enabled ? 'ON ' : 'off'} ${f.name}: `);
  try {
    const res = await fetch(f.url, { headers: { 'User-Agent': 'ZurePick feed check' }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) { console.log(`HTTP ${res.status}`); continue; }
    const items = parseFeed(await res.text(), f.name);
    const recent = items.filter((i) => new Date(i.date).getTime() >= cutoff);
    const teamHits = recent.filter((i) => { const t = ' ' + norm(i.title) + ' '; return names.some((n) => t.includes(n)); });
    console.log(`OK, ${items.length} headlines, ${recent.length} from the last 14 days, ${teamHits.length} name a team we cover`);
    for (const i of teamHits.slice(0, 3)) console.log(`      e.g. ${i.date}  ${i.title.slice(0, 90)}`);
  } catch (e) { console.log(`failed: ${e.message}`); }
}
