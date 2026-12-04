// Scoreline model: a Poisson model from each side's goals scored and conceded before kick-off (same method as the fixture model in build-pages.mjs).
import { buildTeamResultIndex, gamesBefore } from './team-intelligence.mjs';
import { esc } from './render.js';

export function goalIndex(RES) {
  const idx = buildTeamResultIndex(RES);
  let G = 0, N = 0;
  for (const k in idx) for (const x of idx[k]) { G += x.gf; N++; }
  return { idx, avg: N ? G / N : 1.35 };
}
const pmf = (l, n = 8) => { const p = [Math.exp(-l)]; for (let k = 1; k < n; k++) p.push((p[k - 1] * l) / k); return p; };
const valid = (od) => Array.isArray(od) && od.length > 2 && od.every((x) => x > 1);
const pc = (x) => Math.round(x * 100);

export function renderGoalModel(m, gi) {
  const day = String(m.d).slice(0, 10);
  const A = gamesBefore(gi.idx, m.h, day, 20), B = gamesBefore(gi.idx, m.a, day, 20);
  if (A.length < 5 || B.length < 5) return '';
  const g = gi.avg, K = 2, S = (a, k) => a.reduce((s, x) => s + x[k], 0);
  const att = (a) => (S(a, 'gf') + K * g) / (a.length + K), def = (a) => (S(a, 'ga') + K * g) / (a.length + K);
  const lh = Math.min(4, ((att(A) * def(B)) / g) * 1.1), la = Math.min(4, ((att(B) * def(A)) / g) / 1.1);
  const ph = pmf(lh), pa = pmf(la);
  let H = 0, D = 0, Aw = 0, o25 = 0, bt = 0, tot = 0; const cells = [];
  for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) { const p = ph[x] * pa[y]; tot += p; cells.push([x, y, p]); if (x > y) H += p; else if (x == y) D += p; else Aw += p; if (x + y >= 3) o25 += p; if (x > 0 && y > 0) bt += p; }
  H /= tot; D /= tot; Aw /= tot; o25 /= tot; bt /= tot;
  const top = cells.sort((p, q) => q[2] - p[2]).slice(0, 6).map(([x, y, p]) => [`${x}–${y}`, p / tot]);
  const mx = top[0][1], rowsSvg = top.map(([l, p], i) => `<g><text class="gm-l" x="0" y="${i * 24 + 15}">${l}</text><rect class="gm-b" x="38" y="${i * 24 + 3}" width="${Math.max(3, (p / mx) * 200)}" height="16" rx="3"/><text class="gm-v" x="${38 + Math.max(3, (p / mx) * 200) + 6}" y="${i * 24 + 15}">${(p * 100).toFixed(1)}%</text></g>`).join('');
  const mk = valid(m.o) ? (() => { const t = m.o.reduce((s, x) => s + 1 / x, 0); return m.o.map((x) => 1 / x / t); })() : null;
  let cmp = '';
  if (mk) {
    const mine = [H, D, Aw], names = [m.h, 'the draw', m.a];
    let big = 0; for (let i = 1; i < 3; i++) if (Math.abs(mine[i] - mk[i]) > Math.abs(mine[big] - mk[big])) big = i;
    const gap = Math.abs(mine[big] - mk[big]) * 100;
    cmp = gap >= 8 ? `The model and the market disagree most on ${esc(names[big])}: the model says ${pc(mine[big])}%, the margin-free odds say ${pc(mk[big])}%. When a simple goals model and the bookmakers split like this, the model is usually the one missing information such as injuries or lineups.` : `The model and the margin-free odds are close on every result (the widest gap is ${gap.toFixed(0)} points), which is a sign the market is not pricing anything the goals record cannot explain.`;
  }
  return `<section class="mx-card" id="scorelines"><h2>Most likely scorelines</h2><p>Using how often each side has scored and conceded before this game, the model expects about <b>${lh.toFixed(1)}</b> goals for ${esc(m.h)} and <b>${la.toFixed(1)}</b> for ${esc(m.a)}.</p><svg class="gm-svg" viewBox="0 0 330 146" role="img" aria-label="The six most likely scorelines and their probabilities">${rowsSvg}</svg><div class="sc"><table><thead><tr><th></th><th>${esc(m.h)}</th><th>Draw</th><th>${esc(m.a)}</th></tr></thead><tbody><tr><td>Model</td><td>${pc(H)}%</td><td>${pc(D)}%</td><td>${pc(Aw)}%</td></tr>${mk ? `<tr><td>Odds, margin removed</td><td>${pc(mk[0])}%</td><td>${pc(mk[1])}%</td><td>${pc(mk[2])}%</td></tr>` : ''}</tbody></table></div><p>The model gives over 2.5 goals ${pc(o25)}% and both teams to score ${pc(bt)}%. ${cmp}</p><p class="mut">Based on ${A.length} games for ${esc(m.h)} and ${B.length} for ${esc(m.a)}. It does not know about injuries, lineups or motivation, so use it as a cross-check, not a forecast.</p></section>`;
}
