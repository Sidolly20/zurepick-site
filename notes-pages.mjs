// Turns the saved Match Day Notes into pages with their own drawn banner.
import fs from 'node:fs';
const fit = (s) => (s.length > 18 ? s.slice(0, 17) + '…' : s);
function banner(p, esc) {
  const hue = [...p.team].reduce((t, c) => (t * 31 + c.charCodeAt(0)) % 360, 0);
  const dots = [...p.form].reverse().map((r, i) => `<circle cx="${52 + i * 34}" cy="262" r="12" fill="${r === 'W' ? '#fff' : r === 'D' ? 'none' : '#111'}" stroke="#fff" stroke-width="3"/>`).join('');
  return `<svg viewBox="0 0 640 300" role="img" aria-label="${esc(p.title)}" style="width:100%;height:auto;border-radius:14px;font-family:system-ui,sans-serif"><rect width="640" height="300" fill="hsl(${hue} 55% 24%)"/><path d="M430 0H640V300H350Z" fill="hsl(${hue} 60% 33%)"/><circle cx="520" cy="150" r="92" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="3"/><g fill="#fff"><text x="40" y="70" font-size="30" font-weight="700">${esc(fit(p.home))}</text><text x="40" y="108" font-size="30" font-weight="700" fill-opacity=".75">v ${esc(fit(p.away))}</text><text x="520" y="178" font-size="80" font-weight="800" text-anchor="middle">${esc(p.big[0])}</text><text x="40" y="200" font-size="24">${esc(p.big[1])}</text></g>${dots}</svg>`;
}
export function buildMatchNotes({ page, esc }) {
  let posts = []; try { posts = JSON.parse(fs.readFileSync('data/match-notes.json', 'utf8')).posts; } catch {}
  const nice = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  for (const p of posts) page(`note-${p.date}.html`, { mod: p.date, title: `${p.title} | Match Day Notes`, desc: p.body[0], h1: esc(p.title), lead: nice(p.date), crumb: 'Match Day Notes',
    body: `<div class="prose">${banner(p, esc)}<p>${esc(p.body.slice(0, 2).join(' '))}</p><p>${esc(p.body.slice(2).join(' '))}</p><p><a href="match-day-notes.html">More Match Day Notes</a></p></div>` });
  page('match-day-notes.html', { title: 'Match Day Notes: Football Runs, Streaks and Talking Points', desc: 'Short daily notes on unbeaten runs, streaks and matches worth watching, written from recorded results.', h1: 'Match Day Notes', lead: 'One story from the results, on the days there is one to tell.',
    body: `<div class="prose">${posts.map((p) => `<h2><a href="note-${p.date}.html">${esc(p.title)}</a></h2><p>${nice(p.date)}. ${esc(p.body[0])}</p>`).join('') || '<p>The first note appears when there is a story to tell.</p>'}</div>` });
}
