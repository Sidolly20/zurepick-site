// Head-to-head section. 0 meetings: nothing. 1-2: short list with a caution. 3+: totals, goals profile, result strip, every meeting, and a written summary built from the numbers.
import { esc } from './render.js';
const dmy = (d) => d.split('-').reverse().join('/');
const f1 = (x) => x.toFixed(1);
const res = (r) => (r.g > r.c ? 'W' : r.g < r.c ? 'L' : 'D'); // from the first team's point of view
export const hasH2H = (H) => !!(H && Array.isArray(H.rows) && H.rows.length);
export const h2hMentionable = (H) => !!(H && H.n >= 3);

function strip(rows, h) {
  const r = rows.slice(0, 10).reverse();
  return `<svg class="h2h-strip" viewBox="0 0 ${r.length * 34} 34" role="img" aria-label="${esc(`Last ${r.length} meetings from ${h}'s point of view, oldest on the left`)}">${r.map((x, i) => `<g><title>${esc(`${dmy(x.d)}: ${x.hn} ${x.hs}-${x.as} ${x.an}`)}</title><rect class="h2h-${res(x)}" x="${i * 34 + 2}" y="2" width="30" height="30" rx="6"/><text class="h2h-tx" x="${i * 34 + 17}" y="22" text-anchor="middle">${res(x)}</text></g>`).join('')}</svg>`;
}

function summary(rows, h, a, n) {
  const S = [], last = rows[0], run = (t) => { let k = 0; for (const x of rows) if (t(res(x))) k++; else break; return k; };
  const lw = res(last);
  S.push(`The latest meeting, on ${dmy(last.d)}, finished ${esc(last.hn)} ${last.hs}–${last.as} ${esc(last.an)}${lw == 'D' ? '' : `, a win for ${esc(lw == 'W' ? h : a)}`}.`);
  const hw = run((r) => r == 'W'), aw = run((r) => r == 'L'), hu = run((r) => r != 'L'), au = run((r) => r != 'W');
  if (hw >= 2) S.push(`${esc(h)} have won the last ${hw} meetings.`);
  else if (aw >= 2) S.push(`${esc(a)} have won the last ${aw} meetings.`);
  else if (hu >= 3) S.push(`${esc(h)} have not lost in the last ${hu} meetings.`);
  else if (au >= 3) S.push(`${esc(a)} have not lost in the last ${au} meetings.`);
  else S.push('Neither side has built a run in this fixture.');
  const o = rows.filter((x) => x.hs + x.as >= 3).length, b = rows.filter((x) => x.hs > 0 && x.as > 0).length;
  S.push(`${o} of ${n} meetings had three or more goals and both sides scored in ${b}.`);
  if (n < 5) S.push('That is a small sample, so read it as colour rather than evidence.');
  return S.join(' ');
}

export function renderH2H({ h, a, H, tlink }) {
  if (!hasH2H(H)) return '';
  const rows = H.rows, n = rows.length;
  const links = tlink ? `<p>Team pages: ${tlink(h)} · ${tlink(a)}</p>` : '';
  if (n < 3) return `<section class="mx-card" id="h2h"><h2>Head-to-head</h2><ul class="fl">${rows.map((r) => `<li>${esc(r.hn)} ${r.hs}–${r.as} ${esc(r.an)} <small>(${dmy(r.d)})</small></li>`).join('')}</ul><p class="mut">Only ${n} earlier meeting${n == 1 ? '' : 's'} in our data, too few to read a pattern.</p>${links}</section>`;
  const shown = rows.slice(0, 20);
  return `<section class="mx-card" id="h2h"><h2>Head-to-head: ${esc(h)} v ${esc(a)}</h2><div class="mx-h2h"><div><b>${H.hw}</b><span>${esc(h)}</span></div><div><b>${H.dr}</b><span>Draws</span></div><div><b>${H.aw}</b><span>${esc(a)}</span></div></div>${strip(rows, h)}<p>${summary(rows, h, a, n)}</p><p>Across ${n} meetings the average was ${f1(H.avg)} goals a game.</p><div class="sc"><table class="h2h-list"><thead><tr><th>Date</th><th>Home</th><th>Score</th><th>Away</th><th>${esc(h)}</th></tr></thead><tbody>${shown.map((r) => `<tr><td>${dmy(r.d)}</td><td>${esc(r.hn)}</td><td>${r.hs}–${r.as}</td><td>${esc(r.an)}</td><td><i class="fm ${res(r)}">${res(r)}</i></td></tr>`).join('')}</tbody></table></div>${n > 20 ? `<p class="mut">Showing the latest 20 of ${n}.</p>` : ''}<p class="mut">Head-to-head data from football-data.org.</p>${links}</section>`;
}
