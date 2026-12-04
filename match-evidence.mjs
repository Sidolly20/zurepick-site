// "Last results for each side" block for match pages: dated scores plus a goals-for/against chart, from games before kick-off.
import { buildTeamResultIndex, gamesBefore, resOf } from './team-intelligence.mjs';
import { esc } from './render.js';

export const buildEvidenceIndex = buildTeamResultIndex;
const dmy = (d) => d.split('-').reverse().join('/');

function bars(games, label) {
  const g = [...games].reverse(), BW = 16, GAP = 12, W = g.length * (2 * BW + GAP), top = Math.max(3, ...g.map((x) => Math.max(x.gf, x.ga))), sc = 60 / top;
  return `<svg class="ev-svg" viewBox="0 0 ${W} 84" role="img" aria-label="${esc(label)}">${g.map((x, i) => { const x0 = i * (2 * BW + GAP) + GAP / 2; return `<g><title>${esc(`${dmy(x.d)} ${x.home ? 'v' : 'at'} ${x.opp}: scored ${x.gf}, conceded ${x.ga}`)}</title><rect class="ev-f" x="${x0}" y="${68 - x.gf * sc}" width="${BW}" height="${Math.max(x.gf * sc, 1.5)}" rx="2"/><rect class="ev-a" x="${x0 + BW}" y="${68 - x.ga * sc}" width="${BW}" height="${Math.max(x.ga * sc, 1.5)}" rx="2"/><text class="ev-tx" x="${x0 + BW}" y="80" text-anchor="middle">${i + 1}</text></g>`; }).join('')}</svg>`;
}

export function renderEvidence(m, idx) {
  const day = String(m.d).slice(0, 10), N = 6;
  const gh = gamesBefore(idx, m.h, day, N), ga = gamesBefore(idx, m.a, day, N);
  if (gh.length < 4 || ga.length < 4) return '';
  const panel = (team, g) => {
    const w = g.filter((x) => x.gf > x.ga).length, d = g.filter((x) => x.gf == x.ga).length, l = g.length - w - d;
    const gf = g.reduce((s, x) => s + x.gf, 0), gc = g.reduce((s, x) => s + x.ga, 0);
    return `<div class="ev-p"><h3>${esc(team)}</h3><p class="ev-sum">${w}W ${d}D ${l}L · ${gf} scored, ${gc} conceded</p>${bars(g, `${team}: goals scored and conceded in the last ${g.length} games, oldest on the left`)}<div class="sc"><table><tbody>${g.map((x) => `<tr><td>${dmy(x.d)}</td><td>${x.home ? 'H' : 'A'}</td><td>${esc(x.opp)}</td><td>${x.gf}–${x.ga}</td><td><i class="fm ${resOf(x)}">${resOf(x)}</i></td></tr>`).join('')}</tbody></table></div></div>`;
  };
  return `<section class="mx-card" id="results"><h2>The results behind the form</h2><p>Each side's most recent finished games before kick-off. Green bars are goals scored, red bars goals conceded, oldest game on the left.</p><div class="ev-grid">${panel(m.h, gh)}${panel(m.a, ga)}</div><p class="mut">From finished games in our own records; competitions we do not track are missing.</p></section>`;
}
