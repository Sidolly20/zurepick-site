// Per-match context from our own stored data: where each side stands in its league table (data/tables.json)
// and each side's next fixtures (the daily records). Returns '' when there is nothing real to show,
// so no empty heading is ever printed.
import fs from 'node:fs';
import path from 'node:path';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

let TABLES = null, DAYS = null;
function tables() {
  if (TABLES) return TABLES;
  try { TABLES = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data/tables.json'), 'utf8')).tables || {}; }
  catch { TABLES = {}; }
  return TABLES;
}
function days() {
  if (DAYS) return DAYS;
  DAYS = [];
  const dir = path.join(process.cwd(), 'data');
  try {
    for (const f of fs.readdirSync(dir)) {
      if (!/^20\d\d-\d\d-\d\d\.json$/.test(f)) continue;
      try { DAYS.push(...(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).matches || [])); } catch {}
    }
  } catch {}
  return DAYS;
}
const same = (name, row) => {
  const n = norm(name);
  if (!n) return false;
  return [row.full, row.team].some((x) => { const r = norm(x); return r && (r === n || (r.length >= 5 && n.includes(r))); });
};
function rowFor(table, name) { return (table.rows || []).find((r) => same(name, r)) || null; }

function findTable(L, h, a) {
  const T = Object.values(tables());
  const byName = T.find((t) => norm(t.name) && norm(t.name) === norm(L?.name));
  if (byName && rowFor(byName, h) && rowFor(byName, a)) return byName;
  return T.find((t) => rowFor(t, h) && rowFor(t, a)) || null;
}

function standingsHtml(table, h, a) {
  const rh = rowFor(table, h), ra = rowFor(table, a);
  if (!rh || !ra) return '';
  const n = (table.rows || []).length;
  const gap = Math.abs(rh.pts - ra.pts);
  const leader = rh.pts >= ra.pts ? h : a, trail = leader === h ? a : h;
  const lead = rh.pts === ra.pts ? `${esc(h)} and ${esc(a)} are level on ${rh.pts} points.`
    : gap <= 3 ? `Only ${gap} point${gap === 1 ? '' : 's'} separate them, so this is close.`
    : `${esc(leader)} lead ${esc(trail)} by ${gap} points, which is the main thing to know before kick-off.`;
  const max = Math.max(rh.pts, ra.pts, 1);
  const bar = (r, name) => `<div class="bar-row"><span>${esc(name)}</span><span class="bar"><i style="width:${Math.round((r.pts / max) * 100)}%"></i></span><b>${r.pts} pts</b></div>`;
  return `<p>${esc(h)} sit ${rh.pos}${ord(rh.pos)} with ${rh.pts} points from ${rh.p} games, having won ${rh.w}. ${esc(a)} are ${ra.pos}${ord(ra.pos)} on ${ra.pts} from ${ra.p}, with ${ra.w} wins.</p>` +
    `<p>${lead}</p>` +
    `<div class="pts-chart" aria-label="Points comparison">${bar(rh, h)}${bar(ra, a)}</div>`;
}
const ord = (n) => (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10 > 3 ? 0 : n % 10] || 'th');

function nextFixtures(team, after) {
  const t = new Date(after).getTime();
  return days()
    .filter((x) => x && x.d && (x.h === team || x.a === team) && new Date(x.d).getTime() > t && !x.sc)
    .sort((x, y) => new Date(x.d) - new Date(y.d)).slice(0, 3);
}
function when(d) {
  try {
    return new Date(d).toLocaleString('en-GB', { timeZone: 'Africa/Lagos', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' WAT';
  } catch { return d; }
}
function fixturesHtml(team, list) {
  if (!list.length) return '';
  return `<p><b>Next for ${esc(team)}:</b></p><ul>${list.map((x) => `<li>${esc(x.h)} v ${esc(x.a)}, ${when(x.d)}${x.lg ? `, ${esc(x.lg)}` : ''}</li>`).join('')}</ul>`;
}

export function renderTeamContext({ m, h, a, L, now, standings = true }) {
  const parts = [];
  const table = findTable(L, h, a);
  if (table && standings) parts.push(standingsHtml(table, h, a));
  const kickoff = m?.d || now;
  const nh = kickoff ? nextFixtures(h, kickoff) : [], na = kickoff ? nextFixtures(a, kickoff) : [];
  if (nh.length || na.length) {
    parts.push(`<h3>What comes next</h3>${fixturesHtml(h, nh)}${fixturesHtml(a, na)}`);
  }
  if (!parts.filter(Boolean).length) return '';
  return `<section class="mx-card" id="context"><h2>${table && standings ? 'Where the two sides stand' : 'Fixtures ahead'}</h2>${parts.filter(Boolean).join('')}</section>`;
}
