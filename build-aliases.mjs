// Builds data/team-aliases.json from the team names we already collect (league tables and match records).
// Manual corrections in data/team-aliases-manual.json are merged on top and always win.
import fs from 'node:fs';
import path from 'node:path';

export function buildAliases(root = process.cwd()) {
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(root, f), 'utf8')); } catch { return d; } };
const SUFFIX = /\b(fc|cf|sc|afc|cd|ac|as|ss|sk|fk|bk|sv|ud|rc|rcd|ca|ssc|usc|vfb|vfl|tsg|fsv|1\.)\b/gi;
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();

const groups = new Map(); // key -> Set of names
const add = (name) => {
  const n = clean(name); if (!n) return;
  const core = n.replace(SUFFIX, '').replace(/\s+/g, ' ').trim();
  const key = (core || n).toLowerCase().replace(/[^a-z0-9]/g, '');
  const variants = new Set([n, core]);
  if (!groups.has(key)) groups.set(key, new Set());
  for (const v of variants) if (v) groups.get(key).add(v);
};

for (const t of Object.values(read('data/tables.json', { tables: {} }).tables || {})) {
  for (const r of t.rows || []) { add(r.team); add(r.full); }
}
const cutoff = Date.now() - 72 * 86400000;
for (const f of fs.readdirSync(path.join(root, 'data'))) {
  if (!/^20\d\d-\d\d-\d\d\.json$/.test(f)) continue;
  for (const m of read('data/' + f, { matches: [] }).matches || []) {
    if (new Date(m.d).getTime() < cutoff) continue;
    add(m.h); add(m.a);
  }
}

const out = {};
for (const names of groups.values()) {
  const list = [...names].filter((n) => n.length >= 3);
  if (!list.length) continue;
  out[list[0]] = list; // the first name seen (table name when available) is the key
}
const manual = read('data/team-aliases-manual.json', {});
for (const [team, names] of Object.entries(manual)) out[team] = [...new Set([...(out[team] || []), ...names])];

return out;
}

// Run directly for a count only. Nothing is written to the repo, so the daily run never creates commit noise.
if (import.meta.url === `file://${process.argv[1]}`) console.log(`aliases for ${Object.keys(buildAliases()).length} teams`);
