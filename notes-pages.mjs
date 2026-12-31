// Match Day Notes pages, newspaper style: small banner cards, full article, home page block.
import { EARLIER } from './note-story.mjs';
import fs from 'node:fs';
const read = () => { try { return JSON.parse(fs.readFileSync('data/match-notes.json', 'utf8')).posts; } catch { return []; } };
const nice = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const slug = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ (fc|afc|cf)$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
let ids;
function teams() { // name -> { id, lg }, from the saved match days
  if (ids) return ids; ids = new Map(); const seen = new Map();
  const add = (n, v) => { const k = n + '|' + v.lg + '|' + v.cn, c = (seen.get(k) || 0) + (/cup|copa|pokal/i.test(v.lg) ? 0.1 : 1); seen.set(k, c); if (!ids.has(n) || c >= ids.get(n).c) ids.set(n, { ...v, c }); };
  for (const f of fs.readdirSync('data').filter((x) => /^\d{4}-\d\d-\d\d\.json$/.test(x)).sort()) {
    try { for (const x of JSON.parse(fs.readFileSync('data/' + f, 'utf8')).matches) { add(x.h, { id: x.hid, lg: x.lg, cn: x.cn }); add(x.a, { id: x.aid, lg: x.lg, cn: x.cn }); } } catch {}
  }
  return ids;
}
export const crest = (n, esc) => { const t = teams().get(n); return `<span class="cr"><i>${esc(n.slice(0, 2).toUpperCase())}</i>${t?.id ? `<img src="https://sports.bzzoiro.com/img/team/${t.id}/" alt="${esc(n)} badge" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</span>`; };
// signature: a thin coloured line and a small label that says what kind of story this is
const sig = (p, esc) => {
  const [label, color] = p.kind === 'review' ? ['Round Review', '#14532d'] : p.kind === 'trend' ? ['Trend', '#e0a800'] : p.type === 'shock' || p.type === 'stumble' ? ['Upset', '#b3202a'] : p.kind === 'result' ? ['Full Time', 'var(--ink)'] : ['Preview', '#14532d'];
  return `<div style="border-top:3px solid ${color};padding-top:8px;margin-bottom:0;font-size:14px;font-weight:700">ZurePick · ${label}${p.league && p.kind !== 'trend' ? `<span style="font-weight:400;opacity:.7"> · ${esc(p.league)}</span>` : ''}</div>`;
};
const banner = (p, esc) => sig(p, esc) + (p.kind === 'trend' ? `<div class="mdn-h" style="border-top:0"><span></span><b>${esc(p.big[0])}<small>${esc(p.big[1])}</small></b><span></span><em>${esc(p.home)} leads the list</em></div>` : `<div class="mdn-h" style="border-top:0">${crest(p.home, esc)}<b>${esc(p.big[0])}<small>${esc(p.big[1])}</small></b>${crest(p.away, esc)}<em>${esc(p.home)} v ${esc(p.away)}</em></div>`);
const card = (p, esc) => `<a class="mdn-r" href="note-${p.slug || p.date}.html"><span class="mdn-t">${crest(p.home, esc)}${crest(p.away, esc)}</span><span><small>${esc(p.league || 'Football')} · ${nice(p.date)}</small><strong>${esc(p.title)}</strong></span></a>`;
function buildTeams(page, esc) {
  const by = new Map();
  for (const [name, t] of teams()) {
    const file = `team-${slug(name)}.html`;
    if (!fs.existsSync(file)) continue;
    const k = `${t.cn ? t.cn + ' · ' : ''}${t.lg}`;
    if (!by.has(k)) by.set(k, new Map());
    by.get(k).set(file, name);
  }
  if (!by.size) return;
  page('teams.html', { title: 'Football Teams: Fixtures, Form and Predictions', desc: 'Find a team to see its recent results, coming fixtures and our predictions.', h1: 'Teams', lead: 'Find your side for its form, fixtures and our picks.',
    body: `<input id="tq" class="tq" type="search" placeholder="Search for a team" aria-label="Search for a team">${[...by].sort().map(([k, l]) => `<div class="ztg"><h2>${esc(k)}</h2><div>${[...l].sort((a, b) => a[1].localeCompare(b[1])).map(([f, n]) => `<a href="${f}">${crest(n, esc)}<span>${esc(n)}</span></a>`).join('')}</div></div>`).join('')}<script>document.getElementById('tq').oninput=function(){var q=this.value.toLowerCase();document.querySelectorAll('.ztg').forEach(function(s){var n=0;s.querySelectorAll('a').forEach(function(a){var on=a.textContent.toLowerCase().indexOf(q)>-1;a.hidden=!on;n+=on});s.hidden=!n})}</script>` });
}
function links(p) {
  if (p.kind === 'trend') return [['leagues.html', 'Browse the leagues'], ['football-predictions-today.html', 'Today’s predictions']];
  const l = p.links || { h: p.home, a: p.away, lg: p.league, d: '' }, out = [];
  const add = (f, t) => { if (fs.existsSync(f)) out.push([f, t]); };
  add(`prediction-${slug(l.h)}-vs-${slug(l.a)}-${l.d}.html`, `Prediction: ${l.h} v ${l.a}`);
  add(`team-${slug(p.team)}.html`, `${p.team}: fixtures and form`);
  if (l.lg) add(`${slug(l.lg)}-predictions.html`, `${l.lg} predictions`);
  add('football-predictions-today.html', 'Today’s predictions');
  add('how-to-read-football-odds.html', 'How to read odds');
  return out;
}
export const homeNotes = (esc) => { const p = read().slice(0, 4); return p.length ? `<section class="mdn"><h2><a href="match-day-notes.html">Match Day Notes</a></h2><div class="mdn-l">${p.map((x) => card(x, esc)).join('')}</div></section>` : ''; };
export function buildMatchNotes({ page, esc }) {
  const posts = read();
  buildTeams(page, esc);
  for (const p of posts) page(`note-${p.slug || p.date}.html`, { mod: p.date, article: true, title: `${p.title} | Match Day Notes`, desc: parasOf(p)[0].slice(0, 155), h1: esc(p.title), lead: nice(p.date), crumb: 'Match Day Notes',
    body: `<article class="prose mdn-a">${banner(p, esc)}${parasOf(p).map((t) => `<p>${esc(t)}</p>`).join('')}<aside><h2>Read next</h2><ul>${[...links(p), ...posts.filter((x) => x !== p).slice(0, 2).map((x) => [`note-${x.slug || x.date}.html`, x.title]), ['match-day-notes.html', 'All Match Day Notes']].map(([h, t]) => `<li><a href="${h}">${esc(t)}</a></li>`).join('')}</ul></aside></article>` });
  page('match-day-notes.html', { title: 'Match Day Notes: Football Runs, Streaks and Talking Points', desc: 'Short daily notes on unbeaten runs, streaks and matches worth watching, written from recorded results.', h1: 'Match Day Notes', lead: 'Runs, streaks and matches worth talking about.',
    body: posts.length ? `<div class="mdn-l">${posts.map((p) => card(p, esc)).join('')}</div>` : '<p>The first note appears when there is a story to tell.</p>' });
}

// flowing paragraphs: new posts carry their own, older ones are rewritten or joined without headings
function parasOf(p) { return p.paras || EARLIER[`${p.date}|${p.team}`] || (p.sec ? p.sec.map((x) => x[1]) : p.body); }
