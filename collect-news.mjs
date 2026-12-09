// Collects recent team headlines for clubs that play soon, so match and team pages can show a real "team news" feed.
// Source: public Google News RSS search (no key, no account). Each club is fetched at most once every REFRESH_HOURS,
// only clubs with a game in the next WINDOW_HOURS are fetched, and a run never makes more than MAX_FETCH requests,
// so this stays tiny. Output: data/news.json. If anything fails, the old file is kept and the site still builds.
import fs from 'node:fs';
import path from 'node:path';
import { teamKey } from './teams.mjs';

const DATA = path.join(process.cwd(), 'data');
const OUT = path.join(DATA, 'news.json');
const REFRESH_HOURS = 6;      // do not refetch a club more often than this
const WINDOW_HOURS = 48;      // only clubs with a game inside this window
const MAX_FETCH = 40;         // hard cap per run
const KEEP_DAYS = 10;         // drop headlines older than this
const MAX_ITEMS = 6;          // headlines kept per club
const PAUSE_MS = 500;

const decode = (s) => String(s || '')
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const pick1 = (xml, tag) => { const m = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i')); return m ? decode(m[1]) : ''; };

// Words that must appear in a headline for it to count as being about this club.
const GENERIC = new Set(['fc', 'afc', 'cf', 'sc', 'ac', 'fk', 'sk', 'cd', 'ud', 'ca', 'club', 'city', 'united', 'real', 'sporting', 'town', 'athletic', 'de', 'la', 'the', 'rc', 'as', 'us', 'ss']);
export function anchorWords(name) {
  const words = String(name || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(' ').filter(Boolean);
  const strong = words.filter((w) => !GENERIC.has(w) && w.length >= 3);
  return strong.length ? strong : words.filter((w) => w.length >= 3);
}
export function aboutTeam(title, name) {
  const t = String(title || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const anchors = anchorWords(name);
  return anchors.length > 0 && anchors.some((w) => t.includes(w));
}

export function parseRss(xml, teamName, now = Date.now()) {
  const out = [];
  for (const raw of String(xml || '').split(/<item>/i).slice(1)) {
    let title = pick1(raw, 'title');
    const link = pick1(raw, 'link') || (raw.match(/<link>([^<]+)/i) || [])[1] || '';
    const pub = pick1(raw, 'pubDate');
    let source = pick1(raw, 'source');
    // Google News titles end with " - Publisher"
    const cut = title.lastIndexOf(' - ');
    if (cut > 20) { const tail = title.slice(cut + 3).trim(); if (!source) source = tail; if (tail.toLowerCase() === source.toLowerCase()) title = title.slice(0, cut).trim(); }
    const ts = Date.parse(pub);
    if (!title || !/^https?:\/\//.test(link) || !Number.isFinite(ts)) continue;
    if (now - ts > KEEP_DAYS * 864e5 || ts - now > 864e5) continue;
    if (!aboutTeam(title, teamName)) continue;
    out.push({ title: title.slice(0, 180), source: (source || '').slice(0, 60), url: link, ts });
  }
  // newest first, one headline per near-identical title
  out.sort((a, b) => b.ts - a.ts);
  const seen = new Set(), uniq = [];
  for (const x of out) { const k = x.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').slice(0, 60); if (seen.has(k)) continue; seen.add(k); uniq.push(x); }
  return uniq.slice(0, MAX_ITEMS);
}

function upcomingTeams(now) {
  const names = new Map(); // teamKey -> display name
  let files = [];
  try { files = fs.readdirSync(DATA).filter((f) => /^20\d\d-\d\d-\d\d\.json$/.test(f)).sort().slice(-4); } catch { return names; }
  for (const f of files) {
    let matches = [];
    try { matches = JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8')).matches || []; } catch { continue; }
    for (const m of matches) {
      const t = Date.parse(m.d);
      if (!Number.isFinite(t) || m.sc || t < now - 3 * 36e5 || t > now + WINDOW_HOURS * 36e5) continue;
      for (const n of [m.h, m.a]) { const k = teamKey(n); if (k && !names.has(k)) names.set(k, n); }
    }
  }
  return names;
}

async function main() {
  const now = Date.now();
  let store = { updated: 0, teams: {} };
  try { store = JSON.parse(fs.readFileSync(OUT, 'utf8')); store.teams ||= {}; } catch {}
  // forget clubs not refreshed for 14 days so the file stays small
  for (const [k, v] of Object.entries(store.teams)) if (now - (v.fetched || 0) > 14 * 864e5) delete store.teams[k];

  const want = upcomingTeams(now);
  const due = [...want].filter(([k]) => now - (store.teams[k]?.fetched || 0) > REFRESH_HOURS * 36e5).slice(0, MAX_FETCH);
  console.log(`News: ${want.size} clubs play soon, ${due.length} due for refresh.`);
  let changed = false, ok = 0, failed = 0;
  for (const [k, name] of due) {
    try {
      const q = encodeURIComponent(`"${name}" football when:7d`);
      const res = await fetch(`https://news.google.com/rss/search?q=${q}&hl=en-GB&gl=GB&ceid=GB:en`, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ZurePickBot/1.0; +https://zurepick.com)' }, signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const items = parseRss(await res.text(), name, now);
      store.teams[k] = { name, fetched: now, items };
      changed = true; ok++;
    } catch (e) {
      failed++;
      console.log(`News: skipped ${name}: ${e.message}`);
      if (failed >= 5 && ok === 0) { console.log('News: source unreachable, stopping early.'); break; }
    }
    await new Promise((r) => setTimeout(r, PAUSE_MS));
  }
  // age out old headlines already stored
  for (const v of Object.values(store.teams)) v.items = (v.items || []).filter((x) => now - x.ts <= KEEP_DAYS * 864e5);
  if (changed) {
    store.updated = now;
    fs.writeFileSync(OUT, JSON.stringify(store));
  }
  console.log(`News: ${ok} refreshed, ${failed} failed, ${Object.keys(store.teams).length} clubs stored.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  main().catch((e) => { console.log('News: stopped, ' + e.message); });
}
