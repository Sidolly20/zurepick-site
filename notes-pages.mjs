// Match Day Notes pages, newspaper style: small banner cards, full article, home page block.
import fs from 'node:fs';
const read = () => { try { return JSON.parse(fs.readFileSync('data/match-notes.json', 'utf8')).posts; } catch { return []; } };
const nice = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const slug = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ (fc|afc|cf)$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const banner = (p, esc, big) => `<div class="mdn-b${big ? ' big' : ''}"><span class="mdn-k">${esc(p.league || 'Football')}</span><b class="mdn-n">${esc(p.big[0])}<small>${esc(p.big[1])}</small></b><span class="mdn-f">${esc(p.home)} v ${esc(p.away)}</span></div>`;
const card = (p, esc) => `<a class="mdn-c" href="note-${p.date}.html">${banner(p, esc)}<strong>${esc(p.title)}</strong><span>${nice(p.date)}</span></a>`;
function links(p) {
  const l = p.links || { h: p.home, a: p.away, lg: p.league, d: '' }, out = [];
  const add = (f, t) => { if (fs.existsSync(f)) out.push([f, t]); };
  add(`prediction-${slug(l.h)}-vs-${slug(l.a)}-${l.d}.html`, `Prediction: ${l.h} v ${l.a}`);
  add(`team-${slug(p.team)}.html`, `${p.team}: fixtures and form`);
  if (l.lg) add(`${slug(l.lg)}-predictions.html`, `${l.lg} predictions`);
  add('football-predictions-today.html', 'Today’s predictions');
  add('how-to-read-football-odds.html', 'How to read odds');
  return out;
}
export const homeNotes = (esc) => { const p = read().slice(0, 3); return p.length ? `<section class="mdn"><h2><a href="match-day-notes.html">Match Day Notes</a></h2><div class="mdn-g">${p.map((x) => card(x, esc)).join('')}</div></section>` : ''; };
export function buildMatchNotes({ page, esc }) {
  const posts = read();
  for (const p of posts) page(`note-${p.date}.html`, { mod: p.date, article: true, title: `${p.title} | Match Day Notes`, desc: p.body[0], h1: esc(p.title), lead: nice(p.date), crumb: 'Match Day Notes',
    body: `<article class="prose mdn-a">${banner(p, esc, true)}${(p.sec || [['', p.body.join(' ')]]).map(([h, t]) => `${h ? `<h2>${esc(h)}</h2>` : ''}<p>${esc(t)}</p>`).join('')}<aside><h2>Read next</h2><ul>${[...links(p), ...posts.filter((x) => x !== p).slice(0, 2).map((x) => [`note-${x.date}.html`, x.title]), ['match-day-notes.html', 'All Match Day Notes']].map(([h, t]) => `<li><a href="${h}">${esc(t)}</a></li>`).join('')}</ul></aside></article>` });
  page('match-day-notes.html', { title: 'Match Day Notes: Football Runs, Streaks and Talking Points', desc: 'Short daily notes on unbeaten runs, streaks and matches worth watching, written from recorded results.', h1: 'Match Day Notes', lead: 'Runs, streaks and matches worth talking about.',
    body: posts.length ? `<div class="mdn-g">${posts.map((p) => card(p, esc)).join('')}</div>` : '<p>The first note appears when there is a story to tell.</p>' });
}
