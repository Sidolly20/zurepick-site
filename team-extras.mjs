// Extra, data-only blocks for team pages: the clubs either side in the table, and a short "before the next game" note.
import { teamKey } from './teams.mjs';
import { restInfo } from './match-longread.mjs';
import { availabilitySignal } from './team-news.mjs';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ord = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10 > 3 ? 0 : n % 10] || 'th');
const f1 = (n) => (Math.round(n * 10) / 10).toFixed(1);
const hash = (s) => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

// Five rows around the club, so the reader sees who is just above and below and how big the gaps are.
export function renderNeighbours({ rows, team, league, tlink }) {
  const k = teamKey(team), i = (rows || []).findIndex((r) => teamKey(r.team) === k);
  if (i < 0 || rows.length < 6) return '';
  const from = Math.max(0, Math.min(i - 2, rows.length - 5)), slice = rows.slice(from, from + 5), me = rows[i];
  const above = rows[i - 1], below = rows[i + 1];
  const gapUp = above ? above.pts - me.pts : null, gapDown = below ? me.pts - below.pts : null;
  const line = [
    gapUp != null ? (gapUp === 0 ? `level on points with ${esc(above.team)} above them` : `${gapUp} point${gapUp === 1 ? '' : 's'} behind ${esc(above.team)}`) : 'top of the table',
    gapDown != null ? (gapDown === 0 ? `level with ${esc(below.team)} below` : `${gapDown} point${gapDown === 1 ? '' : 's'} clear of ${esc(below.team)}`) : 'bottom of the table',
  ].join(' and ');
  return `<h2>Who is around ${esc(team)}</h2><p>${esc(team)} are ${line}. One result can move them past a neighbour, so the next games for the clubs below matter as much as their own.</p><div class="sc"><table class="cmp nb"><thead><tr><th>Pos</th><th>Team</th><th>P</th><th>GD</th><th>Pts</th></tr></thead><tbody>${slice.map((r) => `<tr${teamKey(r.team) === k ? ' class="hl"' : ''}><td>${r.pos}</td><td>${teamKey(r.team) === k ? `<b>${esc(r.team)}</b>` : (tlink ? tlink(r.team) : esc(r.team))}</td><td>${r.p}</td><td>${r.gd > 0 ? '+' : ''}${r.gd}</td><td><b>${r.pts}</b></td></tr>`).join('')}</tbody></table></div><p class="mut">${esc(league)} table, from the latest daily update.</p>`;
}

// A short note on the next game: the opponent's place in the table, rest, and any availability headlines.
export function renderBeforeNext({ team, nxt, rows, wd, hm }) {
  const n = nxt && nxt[0]; if (!n) return '';
  const m = n.m, home = teamKey(m.h) === teamKey(team), opp = home ? m.a : m.h;
  const orow = (rows || []).find((r) => teamKey(r.team) === teamKey(opp)), mine = (rows || []).find((r) => teamKey(r.team) === teamKey(team));
  const rest = restInfo(team, m.d), s = hash(team + m.d);
  const bits = [];
  bits.push(`${esc(team)} ${home ? 'host' : 'travel to'} ${esc(opp)} on ${wd(m.d)} at ${hm(m.d)} WAT.`);
  if (orow && mine) {
    const diff = orow.pos - mine.pos;
    bits.push(diff === 0 ? '' : s % 2 ? `${esc(opp)} are ${ord(orow.pos)}, ${Math.abs(diff)} place${Math.abs(diff) === 1 ? '' : 's'} ${diff < 0 ? 'above' : 'below'}, with ${f1(orow.gf / orow.p)} scored and ${f1(orow.ga / orow.p)} conceded a game.` : `The opposition sit ${ord(orow.pos)} (${orow.pts} points), ${Math.abs(diff)} place${Math.abs(diff) === 1 ? '' : 's'} ${diff < 0 ? 'higher' : 'lower'}; they score ${f1(orow.gf / orow.p)} and concede ${f1(orow.ga / orow.p)} per game.`);
  }
  if (rest.prev) bits.push(`${esc(team)} will have had ${rest.prev.days} day${rest.prev.days === 1 ? '' : 's'} since their last game${rest.prev.days <= 3 ? ', a quick turnaround' : ''}.`);
  const sig = availabilitySignal(team);
  if (sig.availability) bits.push('Recent headlines mention fitness or availability, so check the team news below.');
  const text = bits.filter(Boolean).join(' ');
  return text.length > 60 ? `<h2>Before ${esc(team)}’s next game</h2><p>${text}</p>` : '';
}
