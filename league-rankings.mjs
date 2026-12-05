// League-page ranking blocks (attack, defence, both-teams-score, over 2.5, in-form) built from the league table and the results we track.
// Block order is set per league, so two league pages do not read identically.
import { teamKey } from './teams.js';
import { esc } from './render.js';
import { buildTeamResultIndex } from './team-intelligence.mjs';

const hash = (s) => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

export function leagueRankings(L, t, RES, tlink, today) {
  const rows = (t && t.rows) || [];
  if (L.cup || rows.length < 8) return '';
  const idx = buildTeamResultIndex(RES), T = rows.filter((r) => r.p >= 5);
  if (T.length < 8) return '';
  const link = (name) => (tlink ? tlink(name) : esc(name));
  const recent = (r, n) => (idx[teamKey(r.team)] || []).filter((g) => g.d <= today).slice(0, n);
  const top = (arr, f, fmt, desc = true, n = 5) => [...arr].sort((a, b) => (desc ? f(b) - f(a) : f(a) - f(b))).slice(0, n).map((r) => `<li>${link(r.team)} <b>${fmt(f(r))}</b></li>`).join('');
  const withG = T.map((r) => ({ r, g: recent(r, 10) })).filter((x) => x.g.length >= 6);
  const goals = rows.reduce((s, r) => s + r.gf, 0), games = rows.reduce((s, r) => s + r.p, 0) / 2;
  const B = [];
  B.push(['Best attacks', `Goals scored per game`, top(T, (r) => r.gf / r.p, (v) => v.toFixed(2))]);
  B.push(['Best defences', `Goals conceded per game, fewest first`, top(T, (r) => r.ga / r.p, (v) => v.toFixed(2), false)]);
  if (withG.length >= 8) {
    const rate = (f) => (x) => x.g.filter(f).length / x.g.length;
    const R = (arr, f, fmt, desc = true) => [...arr].sort((a, b) => (desc ? f(b) - f(a) : f(a) - f(b))).slice(0, 5).map((x) => `<li>${link(x.r.team)} <b>${fmt(f(x))}</b></li>`).join('');
    B.push(['Most both-teams-to-score games', `Share of their last 10 tracked games`, R(withG, rate((g) => g.gf > 0 && g.ga > 0), (v) => `${Math.round(v * 100)}%`)]);
    B.push(['Most games over 2.5 goals', `Share of their last 10 tracked games`, R(withG, rate((g) => g.gf + g.ga >= 3), (v) => `${Math.round(v * 100)}%`)]);
    const pts = (x) => x.g.slice(0, 5).reduce((s, g) => s + (g.gf > g.ga ? 3 : g.gf == g.ga ? 1 : 0), 0);
    B.push(['In form', `Points from their last 5 tracked games`, R(withG, pts, (v) => `${v} pts`)]);
  }
  const k = hash(L.slug) % B.length;
  const ordered = [...B.slice(k), ...B.slice(0, k)];
  const dir = rows.length ? `<h3>All ${rows.length} teams</h3><p>${rows.map((r) => link(r.team)).join(' · ')}</p>` : '';
  return `<div class="prose lgr"><h2>${esc(L.name)} by the numbers</h2><p>${esc(L.name)} sides have scored ${goals} goals in ${Math.round(games)} games this season, an average of ${(goals / games).toFixed(2)} a game. These lists are rebuilt from the table and our tracked results every time the site updates.</p><div class="lgr-g">${ordered.map(([h, s, li]) => `<div class="lgr-b"><h3>${h}</h3><p class="mut">${s}</p><ol>${li}</ol></div>`).join('')}</div>${dir}</div>`;
}
