// Game-by-game results pattern from the results we track (data/results.json). Used on team pages and shared with the match-page modules.
import { teamKey } from './teams.js';
import { esc } from './render.js';

const dmy = (d) => d.split('-').reverse().join('/');
export const resOf = (g) => (g.gf > g.ga ? 'W' : g.gf < g.ga ? 'L' : 'D');

// RES values: [date, home, away, homeGoals, awayGoals]. Returns { teamKey: [game newest first] }.
export function buildTeamResultIndex(RES) {
  const seen = new Set(), by = {};
  for (const r of Object.values(RES || {})) {
    if (!Array.isArray(r) || r.length < 5) continue;
    const [d, h, a, x, y] = r;
    if (!d || typeof x !== 'number' || typeof y !== 'number') continue;
    const kh = teamKey(h), ka = teamKey(a), id = `${d}|${kh}|${ka}`;
    if (seen.has(id)) continue;
    seen.add(id);
    (by[kh] ??= []).push({ d, opp: a, home: true, gf: x, ga: y });
    (by[ka] ??= []).push({ d, opp: h, home: false, gf: y, ga: x });
  }
  for (const k in by) by[k].sort((p, q) => q.d.localeCompare(p.d));
  return by;
}
export const gamesBefore = (idx, team, day, n = 10) => (idx[teamKey(team)] || []).filter((g) => g.d < day).slice(0, n);
const gamesUpTo = (idx, team, day, n = 10) => (idx[teamKey(team)] || []).filter((g) => g.d <= day).slice(0, n);

const COL = { W: 'ti-W', D: 'ti-D', L: 'ti-L' };
// Form timeline, oldest on the left. Each dot is one game.
export function formTimeline(games, label) {
  const g = [...games].reverse(), W = g.length * 30;
  return `<svg class="ti-svg" viewBox="0 0 ${W} 36" role="img" aria-label="${esc(label)}">${g.map((x, i) => `<g><title>${esc(`${dmy(x.d)} ${x.home ? 'v' : 'at'} ${x.opp} ${x.gf}-${x.ga}`)}</title><circle class="${COL[resOf(x)]}" cx="${i * 30 + 15}" cy="18" r="13"/><text class="ti-tx" x="${i * 30 + 15}" y="23" text-anchor="middle">${resOf(x)}</text></g>`).join('')}</svg>`;
}

export function renderTeamIntelligence(idx, team, today, tlink) {
  const g = gamesUpTo(idx, team, today, 12);
  if (g.length < 5) return '';
  const n = g.length, pts = (a) => a.reduce((s, x) => s + (x.gf > x.ga ? 3 : x.gf == x.ga ? 1 : 0), 0);
  const sum = (a, k) => a.reduce((s, x) => s + x[k], 0);
  const scored = g.filter((x) => x.gf > 0).length, cs = g.filter((x) => x.ga == 0).length;
  const btts = g.filter((x) => x.gf > 0 && x.ga > 0).length, o25 = g.filter((x) => x.gf + x.ga >= 3).length;
  const home = g.filter((x) => x.home), away = g.filter((x) => !x.home);
  const S = [];
  S.push(`${esc(team)} scored in ${scored == n ? `all ${n}` : `${scored} of ${n}`} of these games and conceded ${sum(g, 'ga')} goals in total (${(sum(g, 'ga') / n).toFixed(1)} a game).`);
  S.push(cs == 0 ? 'They have not kept a clean sheet in this run.' : `They kept ${cs} clean sheet${cs == 1 ? '' : 's'}.`);
  S.push(`${o25} of the ${n} games had three or more goals, and both sides scored in ${btts}.`);
  if (home.length >= 3 && away.length >= 3) {
    const hp = pts(home) / home.length, ap = pts(away) / away.length;
    S.push(Math.abs(hp - ap) < 0.4 ? `Home and away returns are close (${hp.toFixed(2)} and ${ap.toFixed(2)} points a game).` : `${hp > ap ? 'Home' : 'Away'} form is the stronger side of the record: ${Math.max(hp, ap).toFixed(2)} points a game against ${Math.min(hp, ap).toFixed(2)}.`);
  }
  return `<h2>Last ${n} results, game by game</h2>${formTimeline(g, `${team} results, oldest on the left`)}<p>${S.join(' ')}</p><div class="sc"><table><thead><tr><th>Date</th><th>Venue</th><th>Opponent</th><th>Score</th><th></th></tr></thead><tbody>${g.map((x) => `<tr><td>${dmy(x.d)}</td><td>${x.home ? 'Home' : 'Away'}</td><td>${tlink ? tlink(x.opp) : esc(x.opp)}</td><td>${x.gf}–${x.ga}</td><td><i class="fm ${resOf(x)}">${resOf(x)}</i></td></tr>`).join('')}</tbody></table></div><p class="mut">Built from the finished games in our own records, so it may not cover every competition ${esc(team)} play in.</p>`;
}
