// Checks the built pages against keyword-map.mjs and basic on-page rules. Prints problems; exit code 1 if any page fails.
import fs from 'node:fs';
import { KEYWORD_MAP } from './keyword-map.mjs';
const strip = (h) => h.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, '’').replace(/\s+/g, ' ');
const norm = (s) => strip(s).toLowerCase().replace(/’/g, "'");
const SKIP = new Set(['pick-lab.html']); // hand-built tool page, not generated
const bad = []; const titles = new Map(), descs = new Map(), prim = new Map();
for (const f of fs.readdirSync('.').filter((x) => x.endsWith('.html'))) {
  const h = fs.readFileSync(f, 'utf8');
  if (SKIP.has(f)) continue;
  if (/name="robots"[^>]*noindex/.test(h.slice(0, 6000))) continue;
  const t = (h.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '', d = (h.match(/name="description" content="([^"]*)"/) || [])[1] || '';
  (titles.get(t) ?? titles.set(t, []).get(t)).push(f); (descs.get(d) ?? descs.set(d, []).get(d)).push(f);
  if (d.length < 70 || d.length > 170) bad.push(`${f}: description is ${d.length} characters`);
  const main = (h.match(/<main[\s\S]*?<\/main>/) || [''])[0];
  if ((main.match(/<h1[\s>]/g) || []).length != 1) bad.push(`${f}: needs exactly one h1`);
  const e = KEYWORD_MAP[f]; if (!e) continue;
  const [kw] = e; (prim.get(kw) ?? prim.set(kw, []).get(kw)).push(f);
  const k = kw.toLowerCase(), h1 = (main.match(/<h1[\s\S]*?<\/h1>/) || [''])[0], open = norm(main).split(' ').slice(0, 220).join(' ');
  if (!norm(t).includes(k)) bad.push(`${f}: title missing "${kw}"`);
  if (!norm(h1).includes(k) && !norm(open).includes(k)) bad.push(`${f}: "${kw}" not in H1 or opening text`);
}
for (const [t, fs2] of titles) if (fs2.length > 1) bad.push(`duplicate title on ${fs2.length} pages: ${fs2.slice(0, 3).join(', ')}`);
for (const [d, fs2] of descs) if (fs2.length > 1) bad.push(`duplicate description on ${fs2.length} pages: ${fs2.slice(0, 3).join(', ')}`);
for (const [k, fs2] of prim) if (fs2.length > 1) bad.push(`primary phrase "${k}" used by ${fs2.join(', ')}`);
console.log(bad.length ? bad.join('\n') : 'Keyword audit passed.'); console.log(`${bad.length} problem(s)`);
process.exit(bad.length ? 1 : 0);
