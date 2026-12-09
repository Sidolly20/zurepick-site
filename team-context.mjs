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
  const line = (r, name) => `<tr><td>${r.pos}</td><th scope="row">${esc(name)}</th><td>${r.p}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td>${r.gf}:${r.ga}</td><td><b>${r.pts}</b></td></tr>`;
  const gap = Math.abs(rh.pts - ra.pts);
  const lead = rh.pts === ra.pts ? 'level on points' : `${rh.pts > ra.pts ? esc(h) : esc(a)} lead by ${gap} point${gap === 1 ? '' : 's'}`;
  return `<h3>${esc(table.name)} table, ${esc(table.season || '')}</h3>` +
    `<div class="sc"><table class="cmp"><thead><tr><th>Pos</th><th>Team</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GF:GA</th><th>Pts</th></tr></thead><tbody>${line(rh, h)}${line(ra, a)}</tbody></table></div>` +
    `<p>${esc(h)} are ${rh.pos}${ord(rh.pos)} and ${esc(a)} ${ra.pos}${ord(ra.pos)}; ${lead} in the table.</p>`;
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
  return `<p><b>${esc(team)}</b></p><ul>${list.map((x) => `<li>${esc(x.h)} v ${esc(x.a)}, ${when(x.d)}${x.lg ? ` · ${esc(x.lg)}` : ''}</li>`).join('')}</ul>`;
}

export function renderTeamContext({ m, h, a, L, now }) {
  const parts = [];
  const table = findTable(L, h, a);
  if (table) parts.push(standingsHtml(table, h, a));
  const kickoff = m?.d || now;
  const nh = kickoff ? nextFixtures(h, kickoff) : [], na = kickoff ? nextFixtures(a, kickoff) : [];
  if (nh.length || na.length) {
    parts.push(`<h3>Next fixtures</h3>${fixturesHtml(h, nh)}${fixturesHtml(a, na)}`);
  }
  if (!parts.filter(Boolean).length) return '';
  return `<section class="mx-card" id="context"><h2>Where ${esc(h)} and ${esc(a)} stand</h2>${parts.filter(Boolean).join('')}<p class="mut">Table positions come from the league tables we publish daily. Fixtures come from our stored match records.</p></section>`;
}
