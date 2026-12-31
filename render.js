import { locks } from './slip-lock.mjs';
// Shared by the build script (Node) and the browser (app.js): pure functions that turn match data into HTML.
export const TZ = 'Africa/Lagos', DONE = ['FT', 'AET', 'PEN'], LIVE = ['1H', 'HT', '2H', 'ET', 'P', 'BT', 'LIVE'];
export const PRIO = [39, 140, 135, 78, 61, 2, 3, 848, 88, 94, 45, 40, 179];
export const MK = {
  o: { l: '1X2', s: ['1', 'X', '2'], n: ['Home win', 'Draw', 'Away win'], ev: (i, h, a) => (i == 0 ? h > a : i == 1 ? h == a : a > h) },
  dc: { l: 'Double chance', s: ['1X', '12', 'X2'], n: ['Home or draw', 'Home or away', 'Draw or away'], ev: (i, h, a) => (i == 0 ? h >= a : i == 1 ? h != a : a >= h) },
  ou: { l: 'Over/Under 2.5', s: ['Over', 'Under'], n: ['Over 2.5', 'Under 2.5'], ev: (i, h, a) => (i == 0 ? h + a > 2.5 : h + a < 2.5) },
  o15: { l: 'Over/Under 1.5', s: ['Over', 'Under'], n: ['Over 1.5', 'Under 1.5'], ev: (i, h, a) => (i == 0 ? h + a > 1.5 : h + a < 1.5) },
  o35: { l: 'Over/Under 3.5', s: ['Over', 'Under'], n: ['Over 3.5', 'Under 3.5'], ev: (i, h, a) => (i == 0 ? h + a > 3.5 : h + a < 3.5) },
  bt: { l: 'Both teams score', s: ['Yes', 'No'], n: ['Both score', 'Not both'], ev: (i, h, a) => (i == 0 ? h > 0 && a > 0 : !(h > 0 && a > 0)) },
};
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const hm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
const norm = (od) => { const s = od.reduce((t, x) => t + 1 / x, 0); return od.map((x) => 1 / x / s); };
// Pick = the outcome the bookmaker prices as most likely (margin removed). Without odds, the team-record model (m.pm) is used.
export const MINOD = 1.15; // lowest odds at which we publish a tip
export function pick(m, k) {
  const od = m[k]; let q, o = null;
  if (od && !od.some((x) => !(x > 1))) {
    if (k == 'dc') { if (m.o && !m.o.some((x) => !(x > 1))) { const p = norm(m.o); q = [p[0] + p[1], p[0] + p[2], p[1] + p[2]]; } } else q = norm(od);
    o = true;
  }
  if (!q && k == 'dc' && m.o && !m.o.some((x) => !(x > 1))) { const p = norm(m.o); q = [p[0] + p[1], p[0] + p[2], p[1] + p[2]]; o = 'derived'; } // no double-chance prices: derive the chance from 1X2 odds
  if (!q && m.pm && (k == 'o' || k == 'dc')) { const p = m.pm.map((x) => x / 100); q = k == 'o' ? p : [p[0] + p[1], p[0] + p[2], p[1] + p[2]]; o = false; }
  if (!q) return null;
  const i = q.indexOf(Math.max(...q));
  if ((o === true ? od[i] : 1 / q[i]) < MINOD) return null; // no tip when it pays less than 1.15: a pick at 1.04 wins often but is worth nothing to a bettor
  return { i, c: Math.round(q[i] * 100), od: o === true ? od[i] : null, model: !o };
}
// Best tip for a game across every market (used by the mixed "Top picks" board). 1X2 wins ties.
export function bestPick(m) {
  let best = null;
  for (const k of ['o', 'ou', 'o15', 'o35', 'bt']) { const p = pick(m, k); if (!p || p.c < MIN[k] || (p.od != null && p.od < MINOD)) continue; const sc = p.c - (k == 'o' ? 0 : 3) - (p.model ? 6 : 0); if (!best || sc > best.sc) best = { k, p, sc }; }
  return best;
}
// Quality bar: a pick is only published when its implied chance reaches this level (own tracked results: 1X2 picks under 60% won ~45-50%, 60%+ won ~80%).
export const MIN = { o: 60, dc: 75, ou: 60, o15: 75, o35: 70, bt: 60 };
export function visible(ms, k, o = {}) {
  if (k == 'mix') { const all = o.min === 'all', min = all || o.min === undefined || o.min === '' || o.min === null ? 0 : +o.min; let L = ms.filter((m) => { const b = bestPick(m); return (all || (b && b.p.c >= min)) && (o.sel == null || o.sel === '' || (b && b.p.i === +o.sel)) && (!o.lg || m.li == o.lg) && (!o.match || o.match(m)); }); if (o.q) { const q = o.q.toLowerCase(); L = L.filter((m) => (m.h + ' ' + m.a + ' ' + m.lg + ' ' + m.cn).toLowerCase().includes(q)); } return L; }
  const all = o.min === 'all'; // "All games": list every game we hold, with or without odds or a pick
  const min = all || o.min === undefined || o.min === '' || o.min === null ? MIN[k] : +o.min; // min 0 = show every pick
  let L = ms.filter((m) => { const p = pick(m, k); return (all || (p && p.c >= min)) && (o.sel == null || o.sel === '' || (p && p.i === +o.sel)) && (!o.lg || m.li == o.lg) && (!o.match || o.match(m)); });
  if (o.q) { const q = o.q.toLowerCase(); L = L.filter((m) => (m.h + ' ' + m.a + ' ' + m.lg + ' ' + m.cn).toLowerCase().includes(q)); }
  return L;
}
export const settled = (m) => DONE.includes(m.st) && m.sc && m.sc[0] != null;
export const won = (m, k, pk) => settled(m) && MK[k].ev(pk.i, m.sc[0], m.sc[1]);
const END = ['PST', 'CANC', 'ABD', 'AWD', 'WO', 'SUSP'];
// Match state: finished / live / postponed / kicked-off-but-no-update / not started.
export function state(m, now = Date.now()) {
  const age = now - new Date(m.d).getTime(), sc = m.sc || [null, null];
  if (settled(m)) return { k: 'fin', big: sc[0] + '–' + sc[1], sm: m.st == 'FT' ? 'Full time' : m.st };
  if (END.includes(m.st)) return { k: 'pst', big: '–', sm: 'Postponed' };
  if (LIVE.includes(m.st) && age < 175 * 6e4) { const behind = m.el && m.st != 'HT' && age / 6e4 - m.el > 38; if (behind) return { k: 'ko', big: (sc[0] ?? 0) + '–' + (sc[1] ?? 0), sm: 'Updating score' }; return { k: 'live', big: (sc[0] ?? 0) + '–' + (sc[1] ?? 0), sm: m.st == 'HT' ? 'Half time' : m.el ? m.el + '′' : 'Live' }; }
  if (age > 0) return { k: 'ko', big: sc[0] != null ? sc[0] + '–' + sc[1] : (age > 135 * 6e4 ? 'Result pending' : 'In play'), sm: age > 135 * 6e4 ? '' : 'Kicked off' };
  return { k: 'ns', big: '–', sm: 'Not started' };
}
export function stats(ms, now = Date.now()) {
  let done = 0, live = 0, wait = 0; for (const m of ms) { const k = state(m, now).k; if (k == 'fin') done++; else if (k == 'live') live++; else if (k == 'ko') wait++; }
  const n = ms.length; return { n, done, live, wait, left: n - done - live - wait, pct: n ? Math.round((done / n) * 100) : 0 };
}
export function statsHtml(ms, hit, label = 'Picks today') {
  const s = stats(ms);
  return `<div><b>${s.n || '–'}</b><span>${label}</span></div><div class="lv"><b>${s.live}</b><span>Live now</span></div>${hit && hit.n ? `<div class="ok"><b>${hit.r}%</b><span>Won · 30 days</span></div>` : `<div><b>${s.left}</b><span>Not started</span></div>`}`;
}
import { teamKey } from './teams.js';
import { applyManualCombos } from './manual.mjs';
export let CRESTS = {}; export const setCrests = (c) => { CRESTS = c || {}; };
export const teamHref = (n) => PREVIEWS['t:' + teamKey(n)] || '';
const tlink = (n) => { const h = teamHref(n); return h ? `<a class="tl" href="${esc(h)}" title="${esc(n)} form and next match">${esc(n)}</a>` : esc(n); };
export let PREVIEWS = {}; export const setPreviews = (p) => { PREVIEWS = p || {}; };
const hue = (n) => { let h = 0; for (const c of teamKey(n)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
// Every team gets a badge: the real crest when we have one, otherwise a coloured monogram (same colour for the same team every time).
export const badge = (m, name) => { const id = name === m.h ? m.hid : name === m.a ? m.aid : null, c = CRESTS[teamKey(name)] || (id ? 'https://sports.bzzoiro.com/img/team/' + id + '/' : ''), H = hue(name); return c ? `<img class="bd" src="${esc(c)}" alt="${esc(name)} badge" width="18" height="18" loading="lazy" referrerpolicy="no-referrer" onerror="var i=document.createElement('i');i.className='bd mn';i.style.setProperty('--h','${H}');i.textContent='${esc(mono(name))}';this.replaceWith(i)">` : `<i class="bd mn" style="--h:${H}">${esc(mono(name))}</i>`; };
const dcFrom = (o) => [1 / (1 / o[0] + 1 / o[1]), 1 / (1 / o[0] + 1 / o[2]), 1 / (1 / o[1] + 1 / o[2])];
// One short line under the pick while the game is live: how far the pick is from winning.
function liveHint(m, k, pk, st) {
  if (!pk || st.k != 'live' || !m.sc) return '';
  const h = m.sc[0] ?? 0, a = m.sc[1] ?? 0, g = h + a, L = { ou: 2.5, o15: 1.5, o35: 3.5 }[k];
  if (L && pk.i == 0) { const n = Math.floor(L) + 1 - g; return n <= 0 ? '✓ Already won' : `Needs ${n} more goal${n > 1 ? 's' : ''}`; }
  if (L && pk.i == 1) return g > L ? 'Already lost' : `Still under ${L} goals`;
  if (k == 'bt' && pk.i == 0) return h > 0 && a > 0 ? '✓ Already won' : h == 0 && a == 0 ? 'Needs both teams to score' : 'Needs one more team to score';
  return '';
}
// Home list only: up to three other markets for the same game, so the reader sees more than one pick per match.
const XS = { o: '1X2', dc: 'DC', ou: '2.5', o15: '1.5', bt: 'GG' };
function otherPicks(m, k) {
  return Object.keys(XS).filter((kk) => kk != k).map((kk) => ({ kk, p: pick(m, kk) })).filter((x) => x.p && x.p.c >= (MIN[x.kk] ?? 60)).sort((a, b) => b.p.c - a.p.c).slice(0, 3);
}
// Home list only: tap "Match details" on a row for the actions that matter: add the pick to the slip, save the game, open the match page with its form.
function detailsHtml(m, pk, canAdd) {
  const pv = PREVIEWS[m.id];
  const add = canAdd ? `<button type="button" class="rd-add" onclick="this.closest('.row').querySelector('.oc.pick')?.click();this.textContent='Added to slip'">Add to slip</button>` : '';
  const save = `<button type="button" class="rd-sv" onclick="this.closest('.row').querySelector(':scope > .sv')?.click();this.textContent='Saved'">Save</button>`;
  const page = pv ? `<a class="rd-pg" href="${esc(pv)}">Match page and form →</a>` : '';
  return `<details class="rd"><summary>Match details</summary><div class="rd-b">${add}${save}${page}</div></details>`;
}
// Each market draws its own shape, from the real pick and real odds only.
function shape(m, k, pk, mix) {
  if (!pk || mix) return '';
  const c = pk.c;
  if (k == 'o' && m.o && m.o.every((x) => x > 1)) {
    const p = m.o.map((x) => 1 / x), t = p[0] + p[1] + p[2];
    return `<div class="sh sh-wd">${[m.h, 'Draw', m.a].map((n, i) => `<span class="${i == pk.i ? 'on' : ''}" style="flex:${Math.max(22, Math.round((p[i] / t) * 100))}">${esc(n)}</span>`).join('')}</div>`;
  }
  if (k == 'dc') return `<div class="sh sh-ring" style="--p:${c}%"><i>${c}%</i><span>${esc(MK.dc.n[pk.i])}</span></div>`;
  if (k == 'bt') return `<div class="sh sh-vs"><span>${esc(m.h)}</span><span>${esc(m.a)}</span><b>${esc(MK.bt.n[pk.i])}</b></div>`;
  if (/^(ou|o15|o35)$/.test(k)) {
    const line = k == 'o15' ? 1.5 : k == 'o35' ? 3.5 : 2.5;
    return pk.i == 0 ? `<div class="sh sh-ladder"><b>${c}%</b><span><i style="width:${c}%"></i></span><small>over ${line} goals</small></div>`
      : `<div class="sh sh-cap">${[0, 1, 2, 3].map((i) => `<i class="${i < Math.floor(line) ? 'f' : ''}"></i>`).join('')}<span>${Math.floor(line)} goals at most</span></div>`;
  }
  return '';
}
export function row(m, k, o = {}) {
  let pk = pick(m, k); if (o.bar && pk && pk.c < (MIN[k] ?? 60)) pk = null; // league pages list every game but only show picks that clear the quality bar
  const M = MK[k], od = m[k] || [], st = state(m);
  const w = st.k == 'fin' && pk ? (won(m, k, pk) ? ' win' : ' loss') : '';
  const eo = k == 'dc' && !od.length && m.o && !m.o.some((x) => !(x > 1)) ? dcFrom(m.o) : null;
  const x = pk ? (eo ? eo[pk.i] : od[pk.i]) : null, live = x && x > 1;
  const ic = w == ' win' ? '✓' : w == ' loss' ? '✕' : '';
  const hint = liveHint(m, k, pk, st) || (pk && pk.model ? 'Based on team record · odds not out yet' : '');
  const src = pk ? `${pk.c}% chance · ${pk.model ? 'team-record model' : 'from bookmaker odds'}` : '';
  const inner = pk ? `<span class="pn">${ic ? `<i class="pi">${ic}</i>` : ''}<b>${esc(M.n[pk.i])}</b></span>${w ? `<span class="pr">${w == ' win' ? 'Won' : 'Lost'}</span>` : ''}<span class="pc" title="${src}">${pk.c}%</span><span class="po">${live ? (+x).toFixed(2) : '–'}</span>` : '';
  const bar = !pk ? `<div class="oc nil nopick"><span class="pn"><b>${od.length ? 'No strong pick' : st.k == 'ns' ? 'Odds not out yet' : 'Not tipped'}</b></span><span class="pc">${od.length ? 'Below our quality bar' : st.k == 'ns' ? 'Check back closer to kick-off' : 'No odds were published'}</span></div>`
    : live && !eo ? `<button type="button" class="oc pick" data-k="${k}" data-id="${m.id}" data-i="${pk.i}" data-od="${x}" data-c="${pk.c}" aria-label="${esc(M.n[pk.i])} at ${x}, ${pk.c}% chance" title="${src}">${inner}</button>`
    : `<div class="oc nil pick${eo ? ' est' : ''}" title="${eo ? 'Estimated from the 1X2 odds' : src}">${inner}</div>`;
  const sb = st.k == 'ns' ? '<span class="up">Upcoming</span>' : st.k == 'pst' ? '<span class="pp">Postponed</span>' : `${st.k == 'live' ? '<span class="lvp"><i></i>Live</span>' : ''}<strong>${st.big}</strong><small>${st.sm}</small>`;
  const xs = o.mix && pk ? otherPicks(m, k) : [];
  const strip = xs.length ? `<div class="xp" aria-label="Other predictions for this match">${xs.map(({ kk, p }) => `<span class="xc"><small>${XS[kk]}</small>${esc(MK[kk].s[p.i])}<b>${p.c}%</b></span>`).join('')}</div>` : '';
  const say = pk ? `<p class="say">Our pick: ${esc(M.n[pk.i])}${w ? ` <b>${w == ' win' ? '✓ Won' : '✕ Lost'}</b>` : ''}</p>` : '';
  return `<article class="row mk-${k}${o.mix ? ' mx' + 'r' : ''} ${st.k}${w}${pk ? '' : ' nopk'}" data-id="${m.id}"><time datetime="${esc(m.d)}" title="Kick-off, West Africa Time">${hm(m.d)}<small>WAT</small></time><div class="sb">${sb}</div>${PREVIEWS[m.id] ? `<a class="tm" href="${esc(PREVIEWS[m.id])}" title="Match preview and prediction">` : '<div class="tm">'}<b>${badge(m, m.h)}<span>${PREVIEWS[m.id] ? esc(m.h) : tlink(m.h)}</span></b><b>${badge(m, m.a)}<span>${PREVIEWS[m.id] ? esc(m.a) : tlink(m.a)}</span></b>${PREVIEWS[m.id] ? '</a>' : '</div>'}${say}<div class="ods c${M.s.length}">${o.mix ? `<span class="mkt">${esc(M.l)}</span>` : ''}${bar}${hint ? `<p class="nt">${esc(hint)}</p>` : ''}</div>${shape(m, k, pk, o.mix)}${strip}${o.mix ? detailsHtml(m, pk, live && !eo) : ''}</article>`;
}
const lgSrc = (m) => m.lo || CRESTS['lg:' + normName(m.cn) + ':' + normName(m.lg)] || CRESTS['lg::' + normName(m.lg)] || '';
const lgLogo = (m) => { const s = lgSrc(m); return s ? `<img src="${esc(s)}" alt="${esc(m.lg)} logo" width="20" height="20" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none'">` : ''; };
export function board(ms, k, o = {}) {
  let L = visible(ms, k, o); const mix = k == 'mix', rk = (m) => (mix ? bestPick(m)?.k || 'o' : k), cf = (m) => (mix ? bestPick(m)?.p.c : pick(m, k)?.c) || 0;
  if (o.max) L = L.slice().sort((a, b) => cf(b) - cf(a)).slice(0, o.max);
  if (!L.length && o.min === 'all') return '<div class="empty">No games found for this day yet. The schedule fills in as our data feed updates.</div>';
  if (!L.length) { const n = ms.filter((m) => (!o.lg || m.li == o.lg) && (!o.match || o.match(m))).length; return '<div class="empty">No picks meet our quality bar for this day yet. We only publish games where the chance is strong enough, so quiet days are normal.' + (n && !o.max ? ` <button type="button" class="lnk" data-all>Show all ${n} games</button>` : '') + '</div>'; }
  const held = ms.filter((m) => (!o.lg || m.li == o.lg) && (!o.match || o.match(m))).length;
  const more = ''; // "Showing X of Y" box removed to keep the board clean
  const hint = o.min === 'all' ? `<div class="empty" style="padding:10px 14px;margin-bottom:10px">Showing all ${L.length} games in our data for this day. Games without a tip have no odds yet or did not pass our quality bar.</div>` : '';
  const G = {}; for (const m of L) (G[m.li + '|' + m.cn + '|' + m.lg] ??= []).push(m);
  const rank = (g) => { const i = PRIO.indexOf(+g.split('|')[0]); return i < 0 ? 99 : i; };
  // Leagues with only 1-2 games are merged into one shared card (league shown on each row) so cards hold many matches, not one.
  const SMALL = 3, small = Object.keys(G).filter((g) => G[g].length < SMALL), mergeable = small.length > 1 && small.reduce((n, g) => n + G[g].length, 0) >= 4;
  const tag = (m) => row(m, rk(m), { mix }).replace(/(<\/b>)(<\/a>|<\/div>)/, `$1<small class="lgt">${esc(m.lg)}</small>$2`);
  const big = Object.keys(G).filter((g) => !mergeable || G[g].length >= SMALL).sort((a, b) => rank(a) - rank(b) || G[b].length - G[a].length || a.localeCompare(b)).map((g) => {
    const [, cn, lg] = g.split('|'), x = G[g].sort((a, b) => a.d.localeCompare(b.d));
    return `<section class="lg"><h3>${lgLogo(x[0])}<span>${esc(cn)} · ${esc(lg)}</span><em>${x.length}</em></h3>${x.map((m) => row(m, rk(m), { mix })).join('')}</section>`;
  }).join('');
  if (!mergeable) return hint + more + big;
  const rest = small.flatMap((g) => G[g]).sort((a, b) => a.d.localeCompare(b.d));
  return hint + more + big + `<section class="lg"><h3><span>More matches</span><em>${rest.length}</em></h3>${rest.map(tag).join('')}</section>`;
}
export function topCards(ms, n = 6) {
  const L = ms.filter((m) => !settled(m) && !LIVE.includes(m.st)).map((m) => ({ m, p: pick(m, 'o') })).filter((x) => x.p && x.p.od && x.p.od >= 1.15)
    .sort((a, b) => b.p.c - a.p.c || PRIO.indexOf(a.m.li) - PRIO.indexOf(b.m.li)).slice(0, n);
  if (!L.length) return '';
  return L.map(({ m, p }) => `<div class="tc"><small>${esc(m.lg)} · ${hm(m.d)}</small><b>${esc(m.h)} v ${esc(m.a)}</b><div><span class="tag">${esc(MK.o.n[p.i])}</span><span class="mono">${p.od.toFixed(2)}</span></div><i style="--w:${p.c}%"></i><em>${p.c}% implied</em></div>`).join('');
}

// ---- Odds combos: slips whose odds multiply to about 2, 3 and 5. They are always filled: the search widens step by step when strong picks are scarce. ----
export const COMBOS = [[2, 4], [3, 5], [5, 6]]; // [target odds, most games to start with]
// Slip pages also build a 10 odds slip: fewer, bigger-priced legs (each pays at least 1.45) so it stays short.
export const COMBOS_ALL = [...COMBOS, [10, 5, { minOd: 1.45 }]];
const CAP = 1.45; // a slip may overshoot its target by at most 45%
const LADDER = [70, 65, 60, 55, 50]; // lowest chance allowed for any single game, tried in this order
function bestCombo(C, T, maxLegs) {
  // suf[j] = odds of C[j..] from highest to lowest, used to drop paths that can no longer reach the target
  const n = C.length, suf = new Array(n + 1); suf[n] = []; for (let j = n - 1; j >= 0; j--) suf[j] = [...suf[j + 1], C[j].od].sort((a, b) => b - a);
  const ub = (j, slots) => { let p = 1; for (let t = 0; t < slots && t < suf[j].length; t++) p *= suf[j][t]; return p; };
  let best = null, nodes = 0;
  const go = (i, k, od, pr, legs) => {
    if (od >= T) { if (!best || pr > best.pr + 1e-9 || (Math.abs(pr - best.pr) < 1e-9 && od < best.od)) best = { legs: legs.slice(), od, pr }; return; }
    if (k >= maxLegs || nodes > 400000 || od * ub(i, maxLegs - k) < T) return;
    for (let j = i; j < n; j++) {
      nodes++; const o = od * C[j].od; if (o > T * CAP || o * ub(j + 1, maxLegs - k - 1) < T) continue;
      legs.push(C[j]); go(j + 1, k + 1, o, pr * C[j].p, legs); legs.pop();
    }
  };
  go(0, 0, 1, 1, []); return best;
}
export function combos(ms, now = Date.now(), dedupe = false, list = COMBOS) {
  // every odds-based pick of every game that has not started
  const games = [];
  for (const m of ms) {
    if (state(m, now).k != 'ns') continue;
    const L = []; for (const k in MK) { const p = pick(m, k); if (p && !p.model && p.od > 1.04) L.push({ m, k, i: p.i, od: p.od, c: p.c, p: p.c / 100 }); }
    if (L.length) games.push(L);
  }
  // one leg per game: its strongest pick that meets the chance and odds limits
  const pool = (minC, minOd, skip) => games.map((L) => L.filter((x) => x.c >= minC && x.od >= minOd && !skip.has(x.m.id)).sort((a, b) => b.c - a.c)[0]).filter(Boolean).sort((a, b) => b.p - a.p || b.od - a.od);
  // half the safest games, half the highest-odds ones: only safe short-odds games could never add up to 5.0
  const mix = (P, size) => { const h = Math.ceil(size / 2), hi = [...P].sort((a, b) => b.od - a.od || b.p - a.p); return [...new Set([...P.slice(0, h), ...hi.slice(0, h)])].sort((a, b) => b.p - a.p || b.od - a.od); };
  const used = new Set(), out = [];
  for (const [T, max, cfg] of list) {
    let r = null, minC = 0;
    search: for (const c of LADDER) for (const bonus of [0, 1, 2]) for (const skip of [used, new Set()]) { // prefer new games, then allow repeats
      const P = mix(pool(c, cfg?.minOd ?? (c >= 60 ? 1.15 : 1.08), skip), bonus ? 22 : 28); r = bestCombo(P, T, max + bonus);
      if (r) { minC = Math.min(...r.legs.map((x) => x.c)); break search; }
    }
    if (!r) { // last resort: stack the strongest picks until the target is reached (or all are used)
      const P = pool(0, cfg?.minOd ?? 1.04, new Set()); let od = 1, pr = 1; const legs = [];
      for (const x of P) { if (od >= T || legs.length >= (cfg ? 8 : 10)) break; legs.push(x); od *= x.od; pr *= x.p; }
      if (legs.length) { r = { legs, od, pr }; minC = Math.min(...legs.map((x) => x.c)); }
    }
    if (r) r.legs.forEach((x) => used.add(x.m.id));
    out.push({ target: T, legs: r ? r.legs.sort((a, b) => Date.parse(a.m.d) - Date.parse(b.m.d)) : [], od: r ? r.od : 0, chance: r ? Math.round(r.pr * 100) : 0, minC, short: !!r && r.od < T });
  }
  if (dedupe) { const seen = new Set(); return out.filter((c) => { if (!c.legs.length) return true; const key = c.legs.map((x) => x.m.id + x.k).join('|'); if (seen.has(key)) return false; seen.add(key); return true; }); }
  return out;
}
export function comboHtml(ms, now = Date.now(), opt = {}) {
  const h = comboHtmlInner(ms, now, opt); if (opt.only) return h;
  if (!(h.match(/class="cbx"/g) || []).length) return `<div class="empty combos-none">${opt.when || 'Today’s'} 2, 3 and 5 odds slips are still being prepared. They appear as soon as enough games and odds are published, so check back closer to kick-off.</div>`;
  const n = (h.match(/class="cbx"/g) || []).length;
  return n && n < 3 ? h + '<p class="mut">Only this many different slips can be built from the games priced so far. More appear as odds are published, and fresh 2, 3 and 5 odds slips arrive every morning.</p>' : h;
}
function slipCard(c, opt = {}, now = Date.now()) {
  const day = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(t), today = day(now), tomorrow = day(now + 864e5);
  const tag = (m) => { const d = day(Date.parse(m.d)); return c.tagAll ? new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric' }).format(Date.parse(m.d)) : d == today ? '' : d == tomorrow ? 'Tmrw' : new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric' }).format(Date.parse(m.d)); };
      const first = c.legs[0], last = c.legs[c.legs.length - 1], span = first && last ? (hm(first.m.d) == hm(last.m.d) ? hm(first.m.d) : hm(first.m.d) + ' – ' + hm(last.m.d)) : '';
      const note = c.chance >= 45 ? 'On the safer side for a slip this size.' : c.chance >= 25 ? 'A balanced slip: every extra game lowers the chance.' : 'A bold slip. It pays well but loses more often than it wins.';
      return `<div class="cbx tk${opt.open ? ' open' : ''}"><div class="tk-top"><span class="tk-tag">${c.label || (c.short ? 'Best available' : c.target + '+ odds slip')}</span><span class="tk-k">${c.legs.length} games · ${c.spanText || span + ' WAT'}</span></div><div class="tk-main"><div class="tk-od"><small>Total odds</small><b>${c.od.toFixed(2)}</b></div><div class="tk-g"><small>Combined chance</small><b>${c.chanceText || c.chance + '%'}</b><i style="--w:${Math.max(c.chance, 1)}%"></i></div></div><p class="tk-note">${c.noteText || note}${c.minC < 65 ? ' Includes picks from ' + c.minC + '%.' : ''}</p><button type="button" class="tg" aria-expanded="${opt.open ? 'true' : 'false'}"><span class="t1">See ${c.legs.length} games ▾</span><span class="t2">Hide games ▴</span></button><div class="tk-legs">${c.legs.map((x, n) => `<div class="cl"><time>${tag(x.m) ? `<small>${tag(x.m)}</small>` : ''}${hm(x.m.d)}</time><div class="cm2"><b>${esc(x.m.h)} v ${esc(x.m.a)}</b><small>${c.locked ? `<em class="ls">${legStatus(x, now)}</em> · ` : ''}${esc(x.m.lg)}${opt.legNote ? opt.legNote(x) : ''}</small></div><span class="tag">${esc(MK[x.k].n[x.i])}</span><span class="mono">${x.od.toFixed(2)}</span><i class="lb" style="--w:${x.c}%" title="${x.c}% chance"></i></div>`).join('')}</div><div class="tk-foot">${opt.share ? `<a class="cb" href="https://wa.me/?text=${encodeURIComponent((c.shareName || c.target + ' odds slip') + ' (' + c.od.toFixed(2) + ')\n' + c.legs.map((x) => x.m.h + ' v ' + x.m.a + ' – ' + MK[x.k].n[x.i] + ' @' + x.od.toFixed(2)).join('\n') + '\nhttps://zurepick.com/')}" target="_blank" rel="noopener">Share this slip on WhatsApp</a>` : `<button type="button" class="cb" data-t="${c.target}">Add ${c.legs.length} games to slip</button>`}</div></div>`;
}
// One source for slip contents: the slip pages and the home page tickets both read this.
export function slipList(ms, now = Date.now(), only = 0) {
  const list = liveSlips(ms, now, only), today = lagosDay(now), L = locks().days[today];
  // Only today's slips are locked. Other days keep building from the games still to start.
  if (!L || !ms.some((m) => lagosDay(Date.parse(m.d)) === today)) return list;
  const byId = new Map(ms.map((m) => [String(m.id), m]));
  return (only ? [only] : COMBOS.map((c) => c[0])).map((T) => {
    const s = L.slips[T]; if (!s) return list.find((c) => c.target === T);
    const legs = s.legs.map((x) => ({ ...x, m: byId.get(String(x.m.id)) || x.m }));
    return { target: T, legs, od: s.od, chance: s.chance, minC: s.minC, short: s.od < T, locked: true };
  }).filter(Boolean);
}
const lagosDay = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(t);
export function legStatus(x, now = Date.now()) {
  const s = state(x.m, now);
  if (s.k === 'fin') return won(x.m, x.k, x) ? `Won ${s.big}` : `Lost ${s.big}`;
  if (s.k === 'live') return `Live ${s.big}`;
  if (s.k === 'pst') return 'Postponed';
  return s.k === 'ko' ? 'Awaiting result' : 'Upcoming';
}
function liveSlips(ms, now, only) {
  return applyManualCombos(combos(ms, now, !only, only ? COMBOS_ALL : COMBOS), ms, now, { isOpen: (m, n) => state(m, n).k == 'ns', combos }).filter((c) => !only || c.target === only);
}
function comboHtmlInner(ms, now = Date.now(), opt = {}) {
  return slipList(ms, now, opt.only).map((c) => !c.legs.length
    ? `<div class="cbx empty"><div class="ch"><span>${c.target} odds</span><b>–</b></div><p>${opt.when || 'Today’s'} slip is still being prepared. It appears as soon as enough games and odds are published, so check back soon.</p></div>`
    : slipCard(c, opt, now)).join('');
}

// ---- Jackpot-style slip: up to 15 games per round (Monday-Wednesday, then Thursday-Sunday), one pick per game, every market. ----
// Pays at least 1.35 a leg so the slip is not padded with 1.10s. The chance bar steps down 70, 65, 60, 55, 50 until enough games qualify.
// mins = slip sizes to accept, biggest first (quieter rounds may settle for fewer games).
export const JACKPOT_MIN = 13, JACKPOT_SIZE = 15;
export function jackpotSlip(ms, now = Date.now(), mins = [JACKPOT_MIN]) {
  const games = [];
  for (const m of ms) {
    if (state(m, now).k != 'ns') continue;
    const L = []; for (const k in MK) { const p = pick(m, k); if (p && !p.model && p.od >= 1.35) L.push({ m, k, i: p.i, od: p.od, c: p.c, p: p.c / 100 }); }
    if (L.length) games.push(L);
  }
  for (const min of mins) for (const c of LADDER) {
    const P = games.map((L) => L.filter((x) => x.c >= c).sort((a, b) => b.c - a.c || b.od - a.od)[0]).filter(Boolean).sort((a, b) => b.p - a.p || b.od - a.od);
    if (P.length < min) continue;
    const legs = P.slice(0, JACKPOT_SIZE).sort((a, b) => Date.parse(a.m.d) - Date.parse(b.m.d));
    return { legs, od: legs.reduce((t, x) => t * x.od, 1), pr: legs.reduce((t, x) => t * x.p, 1), minC: Math.min(...legs.map((x) => x.c)), pool: games.length };
  }
  return null;
}
const commas = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
// Result of one jackpot leg: score and won/lost once played. The leg stays on the slip until the round ends.
function legResult(x, now) {
  const s = state(x.m, now);
  if (s.k == 'fin') return won(x.m, x.k, { i: x.i }) ? { k: 'w', t: s.big + ' · ✅ Won' } : { k: 'l', t: s.big + ' · ❌ Lost' };
  if (s.k == 'pst') return { k: 'p', t: 'Postponed' };
  if (s.k == 'live') return { k: 'o', t: s.big + ' · Live' };
  if (s.k == 'ko') return { k: 'o', t: 'Awaiting result' };
  return { k: 'n', t: '' };
}
// s = the round's slip (or null). opt.round = { span: 'Mon – Wed' }.
export function jackpotHtml(s, now = Date.now(), opt = {}) {
  if (!s) return `<div class="empty combos-none">${opt.empty || 'This round’s slip is still filling up. It appears as soon as enough games are priced, so check back soon.'}</div>`;
  const pct = s.pr * 100, one = Math.round(1 / s.pr);
  const res = s.legs.map((x) => legResult(x, now)), n = (k) => res.filter((r) => r.k == k).length;
  const w = n('w'), l = n('l'), p = n('p'), open = n('o') + n('n'), started = w + l + p + n('o') > 0;
  const tally = `${w} won · ${l} lost · ${open} still open${p ? ' · ' + p + ' postponed' : ''}`;
  const noteText = !started ? 'Every game must win, so the chance is small. Play it as a ticket, not a plan.'
    : `<b>${tally}.</b> ${l ? 'A perfect slip is no longer possible.' : open ? 'Every remaining game must still win.' : p ? 'All other games are settled.' : 'Every game won.'} Odds and chance are the ones set before kick-off.`;
  const c = { target: 'jackpot', legs: s.legs, od: s.od, chance: Math.round(pct), minC: s.minC, short: false, tagAll: true,
    label: 'Jackpot-style slip', shareName: 'Jackpot-style slip', spanText: (opt.round?.span || '') + ' · WAT',
    chanceText: pct < 2 ? '1 in ' + commas(one) : Math.round(pct) + '%', noteText };
  return `<div class="combos">${slipCard(c, { share: opt.share !== false, open: true, legNote: (x) => { const r = legResult(x, now); return r.t ? ` · <b${r.k == 'w' ? ' style="color:var(--ok)"' : r.k == 'l' ? ' style="color:var(--live)"' : ''}>${r.t}</b>` : ''; } }, now)}</div>`;
}

// ---- Single shot: ONE game priced around 2.00, the outcome the market rates most likely inside that price band. ----
// Looks at every market we hold (1X2, double chance, goals lines, both teams score and the extra markets), keeps one outcome
// per game and returns at most two games: the shot of the day and a backup. Never a combo, never more than two.
export const SINGLE_BAND = [1.85, 2.3];
export const XM = { h05: ['Home team over 0.5 goals', 'Home team under 0.5 goals'], h15: ['Home team over 1.5 goals', 'Home team under 1.5 goals'], a05: ['Away team over 0.5 goals', 'Away team under 0.5 goals'], a15: ['Away team over 1.5 goals', 'Away team under 1.5 goals'], o05: ['Over 0.5 goals', 'Under 0.5 goals'], u35: ['Over 3.5 goals', 'Under 3.5 goals'], u45: ['Over 4.5 goals', 'Under 4.5 goals'], ht05: ['Over 0.5 first-half goals', 'Under 0.5 first-half goals'], dnb: ['Home to win (draw no bet)', 'Away to win (draw no bet)'], ahh15: ['Home +1.5 handicap', 'Away -1.5 handicap'], aha15: ['Away +1.5 handicap', 'Home -1.5 handicap'] };
// ---- HOW THE SINGLE SHOT IS CHOSEN (settings you can change are in SINGLE_RULES) ----
// 1) A straight Home win or Away win comes first. A draw is never picked.
// 2) Goals markets (Over/Under lines) are only a fill-in when too few win picks exist, and never more than maxGoals per day.
// 3) A win pick must be clearly more likely than the other side (minGap), so coin-flip games are skipped.
// 4) Every price is checked: all three 1X2 prices must be real and the bookmaker margin must look normal.
// 5) One pick per game. The backup always comes from a different game.
export const SINGLE_RULES = {
  tight: [1.9, 2.2],      // preferred odds range
  wide: [1.85, 2.2],      // used only when the preferred range gives too few picks (never above 2.20: higher prices are under 42% likely)
  minGap: 0.08,           // a win pick must beat the opposite side by at least 8 points of chance (0.08)
  maxGoals: 1,            // most Over/Under-type picks allowed in the daily pair
  allowBtts: false,       // Both Teams To Score: false = never used (it was the weakest market in our own results)
  margin: [1.0, 1.2],     // normal bookmaker margin range (1.05 = 5%). Prices outside this are ignored as bad data
};
export function singles(ms, now = Date.now(), max = 2, past = false) {
  const R = SINGLE_RULES, out = [], used = new Set();
  let goals = 0;
  // order of preference: wins in the tight range, wins in the wide range, then goals markets (tight, then wide)
  for (const [kind, band] of [['win', R.tight], ['win', R.wide], ['goals', R.tight], ['goals', R.wide]]) {
    for (const x of singlesIn(ms, now, band, kind, past)) {
      if (out.length >= max) return out;
      if (used.has(x.m.id)) continue;
      if (kind == 'goals') { if (goals >= R.maxGoals) continue; goals++; }
      used.add(x.m.id); out.push(x);
    }
  }
  return out;
}
const sane = (od) => { const s = od.reduce((t, x) => t + 1 / x, 0); return s >= SINGLE_RULES.margin[0] && s <= SINGLE_RULES.margin[1]; };
function singlesIn(ms, now, band, kind, past = false) {
  const R = SINGLE_RULES, cands = [];
  const add = (m, mkt, i, od, q, label, gap = 1) => { if (od >= band[0] && od <= band[1] && gap >= (kind == 'win' ? R.minGap : -1)) cands.push({ m, k: mkt, i, od, c: Math.round(q[i] * 100), p: q[i], label }); };
  for (const m of ms) {
    if (past ? !settled(m) : state(m, now).k != 'ns') continue;
    if (kind == 'win') {
      const od = m.o; if (!od || od.length != 3 || od.some((x) => !(x > 1)) || !sane(od)) continue;
      const q = norm(od);
      add(m, 'o', 0, od[0], q, MK.o.n[0], q[0] - q[2]); // Home win, ahead of Away by this much
      add(m, 'o', 2, od[2], q, MK.o.n[2], q[2] - q[0]); // Away win, ahead of Home by this much
      continue;
    }
    for (const k in MK) {
      if (k == 'o' || (k == 'bt' && !R.allowBtts)) continue; // wins are handled above; BTTS only if switched on
      const od = m[k]; if (!od || od.some((x) => !(x > 1)) || !sane(od)) continue;
      let q; if (k == 'dc') { if (!m.o || m.o.some((x) => !(x > 1))) continue; const p = norm(m.o); q = [p[0] + p[1], p[0] + p[2], p[1] + p[2]]; } else q = norm(od);
      od.forEach((o, i) => add(m, k, i, o, q, MK[k].n[i]));
    }
    if (!past) for (const x of m.mk || []) { const lb = XM[x[0]], o = [x[1], x[2]]; if (!lb || o.some((v) => !(v > 1)) || !sane(o)) continue; const q = norm(o); o.forEach((v, i) => add(m, 'x:' + x[0], i, v, q, lb[i])); }
  }
  // most likely first; if equal, the price closest to 2.00
  return cands.sort((a, b) => b.p - a.p || Math.abs(a.od - 2) - Math.abs(b.od - 2));
}
// Replay: what the single shot would have been on every earlier day we hold, and how it did. Honest numbers, wins and losses.
export function singleRecord(snapsByDate, today, days = 30) {
  const dates = Object.keys(snapsByDate).filter((d) => d < today).sort().slice(-days), out = { days: 0, n: 0, w: 0, ret: 0, b: { n: 0, w: 0 }, last: [] };
  for (const d of dates) {
    const L = singles(snapsByDate[d] || [], 0, 2, true); if (!L.length) continue; out.days++;
    L.forEach((x, i) => { const win = MK[x.k] && settled(x.m) && MK[x.k].ev(x.i, x.m.sc[0], x.m.sc[1]); if (i == 0) { out.n++; if (win) { out.w++; out.ret += x.od; } out.last.push({ d, m: x.m, label: x.label, od: x.od, c: x.c, win: !!win }); } else { out.b.n++; if (win) out.b.w++; } });
  }
  out.profit = out.ret - out.n; out.last = out.last.slice(-10).reverse(); return out;
}
const sgNote = (c) => c >= 56 ? 'The market rates this clearly better than a coin flip.' : c >= 50 ? 'Slightly better than a coin flip, which is about the best any price near 2.00 can offer.' : 'Close to a coin flip. That is normal at these odds.';
export function singleHtml(ms, now = Date.now(), opt = {}) {
  const L = singles(ms, now), when = opt.when || 'Today’s';
  if (!L.length) return `<div class="sgl empty"><p>${when} single shot is still being prepared. It appears as soon as games near 2.00 odds are priced, so check back soon.</p></div>`;
  return L.map((x, n) => {
    const share = 'https://wa.me/?text=' + encodeURIComponent((n ? 'Backup shot' : 'Single shot') + ': ' + x.m.h + ' v ' + x.m.a + ' – ' + x.label + ' @' + x.od.toFixed(2) + '\nhttps://zurepick.com/single-shot-predictions.html');
    return `<article class="sgl${n ? ' bk' : ''}"><div class="sg-h"><span>${n ? 'Backup shot' : 'Single shot'}</span><b>${x.od.toFixed(2)}</b></div><div class="sg-m"><b>${esc(x.m.h)} v ${esc(x.m.a)}</b><small>${esc(x.m.lg)} · ${hm(x.m.d)}</small></div><div class="sg-p">${esc(x.label)}</div><div class="sg-row"><div class="sg-ring" style="--p:${x.c}"><b>${x.c}%</b><small>chance</small></div><p class="sg-c">${sgNote(x.c)}</p></div><a class="sg-s" href="${share}" target="_blank" rel="noopener">Share on WhatsApp</a></article>`;
  }).join('');
}

// ---- League pages: all fixtures of one league for the next days, grouped by day (with or without a pick) ----
export const normName = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
export function leagueTest(spec) {
  const names = (spec.names || []).map(normName), cs = (spec.countries || []).map(normName);
  return (m) => m.li == spec.id || (names.includes(normName(m.lg)) && (!cs.length || cs.some((c) => normName(m.cn).includes(c))));
}
export function fixturesByDay(ms, k, match, o = {}) {
  const now = o.now || Date.now(), day = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(t), today = day(now), tomorrow = day(now + 864e5);
  let L = ms.filter(match); if (o.q) { const q = o.q.toLowerCase(); L = L.filter((m) => (m.h + ' ' + m.a).toLowerCase().includes(q)); }
  const seen = new Set(); L = L.filter((m) => !seen.has(m.id) && seen.add(m.id)).sort((a, b) => Date.parse(a.d) - Date.parse(b.d));
  if (!L.length) return `<div class="empty">${esc(o.empty || 'No fixtures in the next three days. This usually means an international break or a gap between rounds.')}</div>`;
  const G = {}; for (const m of L) (G[day(Date.parse(m.d))] ??= []).push(m);
  const keys = Object.keys(G).sort(), ahead = keys.filter((d) => d >= today), past = keys.filter((d) => d < today).reverse(); // coming games first, then recent results
  const yesterday = day(now - 864e5);
  return [...ahead, ...past].map((d) => {
    const nice = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(d + 'T12:00:00Z'));
    const lead = d == today ? 'Today' : d == tomorrow ? 'Tomorrow' : d == yesterday ? 'Yesterday · results' : d < today ? 'Results' : nice.split(' ')[0];
    return `<section class="lg"><h3><span>${esc(lead)} · ${esc(nice)}</span><em>${G[d].length}</em></h3>${G[d].map((m) => row(m, k, { bar: true })).join('')}</section>`;
  }).join('');
}
const mono = (n) => { const w = String(n || '').split(/[^A-Za-z0-9\u00C0-\u024F]+/).filter(Boolean); return (w.length > 1 ? w.map((x) => x[0]).join('') : (w[0] || '?')).slice(0, 3).toUpperCase(); };
export const emblemOf = (t) => (t ? t.emblem || (t.code ? `https://crests.football-data.org/${t.code}.png` : '') : '');
export const logoImg = (src, name, cls = 'lgo') => { const sz = cls.includes('big') ? 48 : cls.includes('cr') ? 24 : cls.includes('lgo') ? 36 : 28; return `${src ? `<img class="${cls}" src="${esc(src)}" alt="${esc(name)} logo" width="${sz}" height="${sz}" referrerpolicy="no-referrer" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'">` : ''}<i class="${cls} ph"${src ? ' style="display:none"' : ''}>${esc(mono(name))}</i>`; };
export function standingsHtml(t, name, cup = false) {
  if (!t || !t.rows || !t.rows.length) return '';
  const when = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(t.updated));
  const n = t.rows.length, down = cup ? 0 : n >= 20 ? 3 : n >= 14 ? 2 : 1;
  const zone = (x) => (cup ? (x.pos <= 8 ? 'up' : x.pos <= 24 ? 'po' : '') : x.pos <= 4 ? 'up' : x.pos > n - down ? 'dn' : '');
  const crest = (x) => logoImg(x.crest, x.tla || x.team, 'cr');
  const key = cup ? '<span class="z up">Top 8: straight to the last 16</span><span class="z po">9th to 24th: knockout play-off</span>' : '<span class="z up">Top four</span>' + (down ? '<span class="z dn">Relegation zone</span>' : '');
  return `<div class="prose tb"><h2>${esc(name)} table${t.season ? ' ' + esc(t.season) : ''}</h2><div class="sc"><div class="th">${logoImg(emblemOf(t), name, 'lgo big')}<div><b>${esc(name)}</b><small>${t.season ? esc(t.season) + ' · ' : ''}live standings</small></div></div><table class="st"><thead><tr><th>#</th><th>Team</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GF</th><th>GA</th><th>GD</th><th>Pts</th></tr></thead><tbody>${t.rows.map((x) => `<tr class="${zone(x)}"><td>${x.pos}</td><td><span class="tt">${crest(x)}<span>${tlink(x.team)}</span></span></td><td>${x.p}</td><td>${x.w}</td><td>${x.d}</td><td>${x.l}</td><td>${x.gf}</td><td>${x.ga}</td><td class="${x.gd > 0 ? 'gp' : x.gd < 0 ? 'gn' : ''}">${x.gd > 0 ? '+' : ''}${x.gd}</td><td><b>${x.pts}</b></td></tr>`).join('')}</tbody></table></div><p class="zk">${key}</p><p class="mut">Updated ${when} WAT · Data and club badges from football-data.org; badges belong to their clubs.</p></div>`;
}

// ---- Live page: three segments. Live now, kicking off soon (next 4 hours) and today's finished results with every published pick graded. ----
const PICK_ORDER = ['o', 'dc', 'ou', 'o15', 'o35', 'bt'];
function liveCard(m, now) {
  const st = state(m, now), picks = PICK_ORDER.map((k) => { const p = pick(m, k); return p && p.c >= MIN[k] ? { k, p } : null; }).filter(Boolean);
  const href = PREVIEWS[m.id] || '';
  const chips = picks.map(({ k, p }) => { const r = st.k == 'fin' ? (won(m, k, p) ? ' ok' : ' bad') : ''; return `<span class="lp${r}" title="${esc(MK[k].n[p.i])} · ${p.c}%">${r == ' ok' ? '✓' : r == ' bad' ? '✗' : '•'} <b>${esc(MK[k].l)}</b> ${esc(MK[k].n[p.i])} <em>${p.c}%</em></span>`; }).join('');
  const w = st.k == 'fin' ? picks.filter(({ k, p }) => won(m, k, p)).length : 0;
  const sum = st.k == 'fin' && picks.length ? `<span class="ls">${w} of ${picks.length} picks won</span>` : '';
  const t = href ? `<a class="lt" href="${esc(href)}">` : '<div class="lt">', te = href ? '</a>' : '</div>';
  return `<article class="lc ${st.k}" data-id="${m.id}"><div class="lh"><span>${esc(m.cn ? m.cn + ' · ' : '')}${esc(m.lg)}</span><time>${hm(m.d)}</time></div>${t}<b>${badge(m, m.h)}<span>${esc(m.h)}</span></b><b>${badge(m, m.a)}<span>${esc(m.a)}</span></b>${te}<div class="lx">${st.k == 'ko' ? '<strong>In play</strong><small>Score updating</small>' : `<strong>${st.big}</strong><small>${st.sm}</small>`}</div>${chips || st.k == 'fin' ? `<div class="lps">${chips || '<span class="mut">No published pick for this game</span>'}${sum}</div>` : ''}</article>`;
}
export function liveHtml(ms, now = Date.now()) {
  const day = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(t), today = day(now), seen = new Set(), all = [];
  for (const m of ms) if (!seen.has(m.id)) { seen.add(m.id); all.push(m); }
  const S = all.map((m) => ({ m, k: state(m, now).k })), t = (x) => Date.parse(x.m.d);
  const stale = (x) => x.k == 'ko' && now - t(x) > 135 * 6e4, live = S.filter((x) => (x.k == 'live' || x.k == 'ko') && !stale(x)).sort((a, b) => t(a) - t(b));
  const next = S.filter((x) => x.k == 'ns' && t(x) > now).sort((a, b) => t(a) - t(b));
  const soon = next.filter((x) => t(x) - now <= 4 * 36e5), later = soon.length ? [] : next.slice(0, 4);
  const fin = S.filter((x) => (x.k == 'fin' || stale(x)) && (day(t(x)) == today || now - t(x) < 20 * 36e5)).sort((a, b) => t(b) - t(a));
  const wonN = fin.reduce((s, { m }) => s + PICK_ORDER.filter((k) => { const p = pick(m, k); return p && p.c >= MIN[k] && won(m, k, p); }).length, 0), pickN = fin.reduce((s, { m }) => s + PICK_ORDER.filter((k) => { const p = pick(m, k); return p && p.c >= MIN[k]; }).length, 0);
  const seg = (id, title, sub, items, empty, cls = '') => `<section class="lseg ${cls}" id="${id}"><h2>${title}<em>${items.length}</em></h2><p class="mut">${sub}</p>${items.length ? items.map((x) => liveCard(x.m, now)).join('') : `<div class="empty">${empty}</div>`}</section>`;
  const nx = next[0] ? `The next kick-off in our data is ${esc(next[0].m.h)} v ${esc(next[0].m.a)} at ${hm(next[0].m.d)} WAT.` : 'No more games are scheduled in our data for now.';
  return seg('live-now', '<i class="ld"></i>Live now', 'Games in play, with the current score and minute.', live, `No games in play right now. ${nx}`, 'lv')
    + seg('live-soon', soon.length || !later.length ? 'Kicking off in the next 4 hours' : 'Later today', soon.length || !later.length ? 'Not started yet, with our published picks and their chance.' : 'Nothing starts in the next 4 hours, so here are the next games on the list.', soon.length ? soon : later, 'Nothing is lined up in the next 4 hours.')
    + seg('live-done', 'Finished recently', `Final scores from the last day${pickN ? `, with every published pick graded: ${wonN} of ${pickN} won so far` : ''}. A game still waiting for its final score shows “Awaiting result”.`, fin, 'No games have finished yet.', 'fn');
}

// Badge for a heading (team page): just the crest, larger, with the team name as alt text.
export const teamBadge = (name) => { const c = CRESTS[teamKey(name)] || ''; return c ? `<img class=\"bd hb\" src=\"${esc(c)}\" alt=\"${esc(name)} badge\" width=\"36\" height=\"36\" loading=\"lazy\" referrerpolicy=\"no-referrer\" onerror=\"this.replaceWith(Object.assign(document.createElement('i'),{className:'bd mn',textContent:'${esc(mono(name))}'}))\">` : `<i class=\"bd mn\" style=\"--h:${hue(name)}\">${esc(mono(name))}</i>`; };
