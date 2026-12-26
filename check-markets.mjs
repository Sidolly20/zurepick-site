// Read-only check: which extra markets does your free Bzzoiro key return for upcoming games?
import fs from 'node:fs';
import { bsdGet } from './collect-bsd.mjs';

if (!process.env.BZZOIRO_KEY) throw new Error('BZZOIRO_KEY is not set.');
const day = (o) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(Date.now() + o * 864e5);
const games = [0, 1, 2].flatMap((o) => { try { return JSON.parse(fs.readFileSync(`data/${day(o)}.json`, 'utf8')).matches; } catch { return []; } })
  .filter((m) => m.bid && m.st === 'NS' && Date.parse(m.d) > Date.now())
  .sort((a, b) => (a.li >= 100000) - (b.li >= 100000) || Date.parse(a.d) - Date.parse(b.d)).slice(0, 40);
const st = { calls: 0 }, seen = {}, paths = new Set();
let ok = 0, sample = null;
const walk = (v, p, depth) => { if (depth > 3 || !v || typeof v !== 'object') return; for (const [k, x] of Object.entries(v)) { const q = Array.isArray(v) ? p + '[]' : p ? p + '.' + k : k; if (!Array.isArray(v)) paths.add(q); walk(x, q, depth + 1); } };

for (const m of games) {
  try {
    const j = await bsdGet(`/odds/?event_id=${m.bid}&limit=200`, st), rows = j.results || j;
    const found = new Set(rows.map((r) => [r.market, r.period ?? r.period_id].filter((x) => x != null).join(' / ')));
    for (const k of found) seen[k] = (seen[k] || 0) + 1;
    const one = await bsdGet(`/events/${m.bid}/odds/`, st);
    walk(one, '', 0);
    if (rows.length && !sample) sample = { game: `${m.h} v ${m.a}`, feedRow: rows[0], matchOdds: one };
    ok++;
  } catch (e) { console.error(m.h, 'v', m.a, e.message); }
}
const out = [
  `## Market check: ${ok} of ${games.length} upcoming games read (${st.calls} requests)`, '',
  '### Odds feed: number of games with each market', ...Object.entries(seen).sort((a, b) => b[1] - a[1]).map(([k, n]) => `- ${k}: ${n}`), '',
  '### Fields on the per-match odds', '```', [...paths].sort().join('\n'), '```', '',
  '### One sample', '```json', JSON.stringify(sample, null, 1).slice(0, 8000), '```',
].join('\n');
console.log(out);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, out + '\n');
