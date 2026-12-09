// A long, varied write-up for every upcoming or live match page. It is built only from data the site really holds:
// table, recent results, head-to-head, the odds, rest days from the stored fixture list and the team-news headlines.
// Three different layouts (editorial, talking points, the case for each side) are chosen from the match angle,
// so pages do not all read or look the same. A sentence is only written when the data for it exists.
import fs from 'node:fs';
import path from 'node:path';
import { teamKey } from './teams.mjs';
import { availabilitySignal } from './team-news.mjs';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hash = (s) => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const f1 = (n) => (Math.round(n * 10) / 10).toFixed(1);
const ord = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10 > 3 ? 0 : n % 10] || 'th');
const DAY = 864e5;

// ---------- fixture list from the daily records: rest days and what comes next ----------
let SCHED = null;
function schedule() {
  if (SCHED) return SCHED;
  SCHED = new Map();
  const dir = path.join(process.cwd(), 'data');
  let files = [];
  try { files = fs.readdirSync(dir).filter((f) => /^20\d\d-\d\d-\d\d\.json$/.test(f)); } catch { return SCHED; }
  const seen = new Set();
  for (const f of files) {
    let ms = [];
    try { ms = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).matches || []; } catch { continue; }
    for (const x of ms) {
      const t = Date.parse(x.d);
      if (!x.h || !x.a || !Number.isFinite(t)) continue;
      const id = x.id || `${x.d}|${x.h}|${x.a}`;
      if (seen.has(id)) continue; seen.add(id);
      const done = Array.isArray(x.sc) && x.sc.length === 2 && x.sc.every((n) => typeof n === 'number');
      for (const [team, home, opp] of [[x.h, true, x.a], [x.a, false, x.h]]) {
        const k = teamKey(team); if (!k) continue;
        if (!SCHED.has(k)) SCHED.set(k, []);
        SCHED.get(k).push({ t, home, opp, lg: x.lg || '', done, sc: done ? x.sc : null });
      }
    }
  }
  for (const v of SCHED.values()) v.sort((p, q) => p.t - q.t);
  return SCHED;
}
export function restInfo(team, kickoff) {
  const list = schedule().get(teamKey(team)) || [], k = Date.parse(kickoff);
  if (!Number.isFinite(k)) return {};
  let prev = null, next = null;
  for (const g of list) { if (g.t < k - 2 * 36e5 && g.done) prev = g; else if (g.t > k + 2 * 36e5 && !next) next = g; }
  return {
    prev: prev && k - prev.t <= 21 * DAY ? { ...prev, days: Math.max(1, Math.round((k - prev.t) / DAY)) } : null,
    next: next && next.t - k <= 14 * DAY ? { ...next, days: Math.max(1, Math.round((next.t - k) / DAY)) } : null,
  };
}
const wdName = (t) => new Date(t).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'Africa/Lagos' });
const scoreFor = (g) => (g.home ? `${g.sc[0]}-${g.sc[1]}` : `${g.sc[1]}-${g.sc[0]}`); // team's own goals first
const outcome = (g) => { const [a, b] = g.home ? g.sc : [g.sc[1], g.sc[0]]; return a > b ? 'won' : a < b ? 'lost' : 'drew'; };

export function renderLongRead(c) {
  const { m, L, hr, ar, H, formH = [], formA = [], M, state, file } = c;
  if (state === 'post' || !M) return '';
  const h = m.h, a = m.a, H_ = esc(h), A_ = esc(a);
  const V = (arr, salt) => arr[hash(file + salt) % arr.length];

  // ---------- raw facts ----------
  const hp = hr && hr.p ? hr.pts / hr.p : null, ap = ar && ar.p ? ar.pts / ar.p : null;
  const hGF = hr && hr.p ? hr.gf / hr.p : null, hGA = hr && hr.p ? hr.ga / hr.p : null, aGF = ar && ar.p ? ar.gf / ar.p : null, aGA = ar && ar.p ? ar.ga / ar.p : null;
  const lastOf = (i) => { if (!i) return ''; const [x, y] = String(i.s).split('–'); const own = i.ha == 'H' ? `${x}–${y}` : `${y}–${x}`; return `a ${own} ${i.r == 'W' ? 'win' : i.r == 'L' ? 'defeat' : 'draw'} ${i.ha == 'H' ? 'at home to' : 'away at'} ${esc(i.opp)}`; };
  const form5 = (f) => { const x = f.slice(0, 5); return { n: x.length, w: x.filter((i) => i.r == 'W').length, d: x.filter((i) => i.r == 'D').length, l: x.filter((i) => i.r == 'L').length, pts: x.reduce((t, i) => t + (i.r == 'W' ? 3 : i.r == 'D' ? 1 : 0), 0), latest: x.find((i) => i.s) }; };
  const fh = form5(formH), fa = form5(formA);
  const rH = restInfo(h, m.d), rA = restInfo(a, m.d);
  const nH = availabilitySignal(h), nA = availabilitySignal(a);
  const homeGames = c.resGames ? c.resGames(h, String(m.d).slice(0, 10), 30).filter((g) => g.home) : [];
  const awayGames = c.resGames ? c.resGames(a, String(m.d).slice(0, 10), 30).filter((g) => !g.home) : [];
  const rec = (g) => ({ n: g.length, w: g.filter((x) => x.gf > x.ga).length, d: g.filter((x) => x.gf == x.ga).length, l: g.filter((x) => x.gf < x.ga).length, gf: g.reduce((t, x) => t + x.gf, 0), ga: g.reduce((t, x) => t + x.ga, 0) });
  const hHome = homeGames.length >= 3 ? rec(homeGames.slice(0, 8)) : null, aAway = awayGames.length >= 3 ? rec(awayGames.slice(0, 8)) : null;
  const tot = M.eh != null ? M.eh + M.ea : null;

  // ---------- sentences, one per topic. Each returns '' when the data is missing ----------
  const S = {};
  S.table = () => {
    if (!hr || !ar) return '';
    const gap = Math.abs(hr.pts - ar.pts), ppgGap = Math.abs(hp - ap);
    const base = V([
      `${H_} are ${ord(hr.pos)} in the ${esc(L.name)} on ${hr.pts} points from ${hr.p}; ${A_} are ${ord(ar.pos)} on ${ar.pts} from ${ar.p}.`,
      `In the ${esc(L.name)} table it is ${H_} in ${ord(hr.pos)} (${hr.pts} points) against ${A_} in ${ord(ar.pos)} (${ar.pts}).`,
      `The ${esc(L.name)} table has ${ord(hr.pos)}-placed ${H_} (${hr.pts} points, ${hr.p} played) facing ${ord(ar.pos)}-placed ${A_} (${ar.pts} points, ${ar.p} played).`], 't1');
    const tail = ppgGap >= 0.5
      ? ` Per game that is ${hp.toFixed(2)} points against ${ap.toFixed(2)}, which is why ${hp > ap ? H_ : A_} are the side the table leans towards.`
      : ` Per game they are close, ${hp.toFixed(2)} against ${ap.toFixed(2)}, so the table does not separate them much${gap >= 4 ? ' (the raw points gap is down to games played)' : ''}.`;
    return base + tail;
  };
  const formLine = (name, f5, st, side) => {
    if (f5.n < 3) return '';
    const run = st.w >= 3 ? `${st.w} straight wins` : st.u >= 5 ? `${st.u} games unbeaten` : st.l >= 3 ? `${st.l} defeats in a row` : st.nw >= 5 ? `${st.nw} games without a win` : '';
    const last = f5.latest ? `, the latest ${lastOf(f5.latest)}` : '';
    const rec5 = `${f5.w} win${f5.w == 1 ? '' : 's'}, ${f5.d} draw${f5.d == 1 ? '' : 's'} and ${f5.l} defeat${f5.l == 1 ? '' : 's'} from the last ${f5.n}`;
    if (run) return V([`${esc(name)} arrive on a run of ${run} (${rec5}${last}).`, `The shape of ${esc(name)}’s season right now is ${run}: ${rec5}${last}.`], 'f' + side);
    return V([`${esc(name)} have ${rec5}${last}.`, `Recent form for ${esc(name)} reads ${rec5}${last}.`, `Over their last ${f5.n}, ${esc(name)} have taken ${f5.pts} point${f5.pts == 1 ? '' : 's'} (${f5.w}W ${f5.d}D ${f5.l}L)${last}.`], 'f' + side);
  };
  S.formH = () => formLine(h, fh, M.sh, 'h');
  S.formA = () => formLine(a, fa, M.sa, 'a');
  S.form = () => [S.formH(), S.formA()].filter(Boolean).join(' ');
  const restLine = (name, r) => {
    if (!r.prev) return '';
    const p = r.prev, d = p.days;
    const how = d <= 3 ? 'a short turnaround' : d >= 8 ? 'more than a week to prepare' : '';
    return V([`${esc(name)} ${outcome(p)} ${scoreFor(p)} ${p.home ? 'at home to' : 'away at'} ${esc(p.opp)} ${d} day${d == 1 ? '' : 's'} before this one${how ? ', ' + how : ''}.`, `${d} day${d == 1 ? '' : 's'} ago ${esc(name)} ${outcome(p)} ${scoreFor(p)} ${p.home ? 'at home to' : 'away at'} ${esc(p.opp)}${how ? ': ' + how : ''}.`], 'r' + name);
  };
  S.rest = () => {
    const x = [restLine(h, rH), restLine(a, rA)].filter(Boolean);
    if (!x.length) return '';
    const dh = rH.prev?.days, da = rA.prev?.days;
    const edge = dh && da && Math.abs(dh - da) >= 3 ? ` That leaves ${dh < da ? H_ : A_} with the shorter rest, which can show in the final twenty minutes.` : '';
    return x.join(' ') + edge;
  };
  S.next = () => {
    const bits = [[h, rH], [a, rA]].filter(([, r]) => r.next && r.next.days <= 5 && r.next.lg).map(([n, r]) => `${esc(n)} have ${r.next.home ? esc(r.next.opp) + ' at home' : 'a trip to ' + esc(r.next.opp)} in the ${esc(r.next.lg)} on ${wdName(r.next.t)}`);
    if (!bits.length) return '';
    const other = [rH, rA].some((r) => r.next && r.next.days <= 5 && r.next.lg && r.next.lg !== L.name);
    return `Look ahead as well: ${bits.join(', and ')}. ${other ? 'A game in another competition so soon is the kind of fixture that can lead a coach to rotate.' : 'With so little time between games, recovery matters.'}`;
  };
  S.venue = () => {
    const x = [];
    if (hHome) x.push(`${H_} have ${hHome.w} win${hHome.w == 1 ? '' : 's'}, ${hHome.d} draw${hHome.d == 1 ? '' : 's'} and ${hHome.l} defeat${hHome.l == 1 ? '' : 's'} in their last ${hHome.n} tracked home games (${f1(hHome.gf / hHome.n)} scored, ${f1(hHome.ga / hHome.n)} conceded)`);
    if (aAway) x.push(`${A_} have ${aAway.w} win${aAway.w == 1 ? '' : 's'}, ${aAway.d} draw${aAway.d == 1 ? '' : 's'} and ${aAway.l} defeat${aAway.l == 1 ? '' : 's'} in their last ${aAway.n} tracked away games (${f1(aAway.gf / aAway.n)} scored, ${f1(aAway.ga / aAway.n)} conceded)`);
    return x.length ? x.join('; ') + '.' : '';
  };
  S.goals = () => {
    if (tot == null) return M.o25 != null ? `The goals market rates over 2.5 at ${M.o25}%${M.bt != null ? ` and both teams to score at ${M.bt}%` : ''}.` : '';
    const read = tot >= 2.9 ? 'an open game' : tot <= 2.2 ? 'a game that could stay tight' : 'a middling goals game';
    return `${H_} score ${f1(hGF)} and concede ${f1(hGA)} a game; ${A_} score ${f1(aGF)} and concede ${f1(aGA)}. Blending each attack with the other’s defence points to about ${f1(tot)} goals in total, ${read}${M.o25 != null ? `, and the over 2.5 price (${M.o25}%) ${M.o25 >= 55 && tot >= 2.6 || M.o25 <= 45 && tot <= 2.4 ? 'agrees' : 'tells a slightly different story'}` : ''}.`;
  };
  S.h2h = () => {
    if (!H || H.n < 3) return '';
    const lead = H.hw > H.aw ? H_ : H.aw > H.hw ? A_ : null;
    return `In their last ${H.n} meetings ${H.hw ? `${H_} won ${H.hw}` : `${H_} did not win`}, ${H.aw ? `${A_} won ${H.aw}` : `${A_} did not win`} and ${H.dr} ${H.dr == 1 ? 'was a draw' : 'were draws'}, averaging ${f1(H.avg)} goals${lead ? `, an edge to ${lead}` : ', with nothing to choose between them'}. Old results are context, not a prediction: squads change.`;
  };
  S.market = () => {
    if (!M.fav) return '';
    const price = M.fi == 1 ? m.o[1] : m.o[M.fi];
    const imp = (1 / price).toFixed(2);
    const near = M.fc < 42 ? `No result gets above ${M.fc}%, so this is a game the market cannot separate` : M.fc >= 60 ? `${esc(M.fav)} are clear favourites at ${price.toFixed(2)}, a price that needs them to land about ${Math.round(100 / price)} times in 100 to break even` : `${esc(M.fav)} are favoured at ${price.toFixed(2)} (${M.fc}% once the margin is taken out)`;
    const draw = M.pd >= 28 ? ` The draw sits at ${M.pd}%, higher than a typical game, which is why double chance is worth a look.` : '';
    const PL = { o: 'result pick', ou: 'goals pick', bt: 'both-teams-to-score pick', dc: 'double chance pick', o15: 'over 1.5 pick', o35: 'goals pick' };
    const best = c.ps && c.ps.length ? [...c.ps].sort((x, y) => (y[1].c || 0) - (x[1].c || 0))[0] : null, top = best ? best[1].c : null, pl = best ? (PL[best[0]] || 'pick') : '';
    const pk = top ? V([` Our strongest call here, the ${pl}, is rated ${top}%, which still means about ${100 - top} in 100 miss.`, ` Even the ${pl}, our strongest call on this game at ${top}%, misses roughly ${100 - top} times in 100.`], 'pk') : V([' Nothing here clears our quality bar, so we publish no pick. Skipping a game is a decision too.', ' No pick clears our bar on this one, so we leave it unpublished rather than force it.'], 'np');
    void imp;
    return `${near}.${draw}${pk}`;
  };
  S.news = () => {
    const x = [];
    if (nH.availability) x.push(H_); if (nA.availability) x.push(A_);
    if (x.length) return `Recent headlines flag fitness or availability stories for ${x.join(' and ')}; the team news section below links to them. Line-ups can change a price quickly, so read them before kick-off.`;
    return nH.total || nA.total ? 'Recent headlines carry no fitness or suspension stories for either side, but confirmed line-ups only appear shortly before kick-off.' : '';
  };

  // ---------- three or four stat tiles, whichever are most unusual for this game ----------
  const T = [];
  if (hp != null && ap != null) T.push({ s: Math.abs(hp - ap) * 2, v: `${hp.toFixed(1)} v ${ap.toFixed(1)}`, l: 'Points per game' });
  if (tot != null) T.push({ s: Math.abs(tot - 2.7) * 1.4, v: f1(tot), l: 'Goals expected' });
  if (rH.prev && rA.prev) T.push({ s: Math.abs(rH.prev.days - rA.prev.days) / 2.2, v: `${rH.prev.days} v ${rA.prev.days}`, l: 'Days since last game' });
  if (H && H.n >= 4) T.push({ s: Math.abs(H.hw - H.aw) / 1.5, v: `${H.hw}-${H.dr}-${H.aw}`, l: `Last ${H.n} meetings` });
  if (M.fc != null) T.push({ s: Math.abs(M.fc - 45) / 14, v: `${M.fc}%`, l: M.fc < 42 ? 'Top result' : 'Favourite’s chance' });
  if (fh.n >= 3 && fa.n >= 3) T.push({ s: Math.abs(fh.pts - fa.pts) / 3, v: `${fh.pts} v ${fa.pts}`, l: 'Points from last 5' });
  if (M.bt != null) T.push({ s: Math.abs(M.bt - 50) / 14, v: `${M.bt}%`, l: 'Both teams to score' });
  T.sort((x, y) => y.s - x.s);
  const tiles = T.slice(0, 3);
  const strip = tiles.length >= 2 ? `<div class="rd-stats">${tiles.map((x) => `<div><b>${esc(x.v)}</b><span>${esc(x.l)}</span></div>`).join('')}</div>` : '';

  // ---------- choose a layout from the angle ----------
  const id = M.angle?.id || 'standard';
  const pref = /^(summit|sixpointer|marketvstable|coinflip|draw|roadfav|banker|streak|unbeaten|slump)/.test(id) ? ['C', 'C', 'A', 'B'] : /^(goals|tight|bttsyes|cleansheet|h2h|attackdefence|bigwin)/.test(id) ? ['B', 'B', 'A', 'C'] : ['A', 'B', 'A', 'C'];
  const layout = pref[hash(file + 'lay') % 4];
  const tag = (cls, t) => `<span class="rd-tag ${cls}">${t}</span>`;
  let body = '', title = '';

  if (layout === 'A') {
    title = V([`The long read: ${H_} v ${A_}`, `What decides ${H_} v ${A_}`, `Reading ${H_} v ${A_} in full`], 'ta');
    const P = [S.table() || S.market(), S.form(), [S.rest(), S.next()].filter(Boolean).join(' '), [S.venue(), S.goals(), S.h2h()].filter(Boolean).join(' '), [S.news(), S.table() ? S.market() : ''].filter(Boolean).join(' ')].filter(Boolean);
    body = `<div class="rd-ed">${P.map((p) => `<p>${p}</p>`).join('')}</div>`;
  } else if (layout === 'B') {
    const raw = [['The table', S.table()], ['Form', S.form()], ['Rest and schedule', [S.rest(), S.next()].filter(Boolean).join(' ')], ['Home and away', S.venue()], ['Goals', S.goals()], ['History', S.h2h()], ['The price', S.market()], ['Availability', S.news()]].filter(([, t]) => t);
    const lead = /goals|tight|btts|clean|attack/.test(id) ? 'Goals' : /h2h/.test(id) ? 'History' : 'The price';
    raw.sort((x, y) => (y[0] === lead) - (x[0] === lead));
    const pts = raw.slice(0, 5);
    title = `${pts.length} things worth knowing about ${H_} v ${A_}`;
    body = `<ol class="rd-pts">${pts.map(([k, t], i) => `<li><span class="rd-n">${i + 1}</span><div><b>${k}</b><p>${t}</p></div></li>`).join('')}</ol>`;
  } else {
    title = V([`${H_} v ${A_}: the case for each side`, `Two ways this game can go: ${H_} and ${A_}`], 'tc');
    const edge = (x, y, low) => (x == null || y == null || Math.abs(x - y) < 0.01 ? false : low ? x < y : x > y);
    const side = (name, own, opp, isHome) => {
      const L_ = [];
      const row = own === 'h' ? hr : ar, orow = own === 'h' ? ar : hr;
      if (row && orow) L_.push(`${tag(edge(row.pts / row.p, orow.pts / orow.p) ? 'up' : '', edge(row.pts / row.p, orow.pts / orow.p) ? 'Edge' : 'Table')} ${ord(row.pos)} with ${(row.pts / row.p).toFixed(2)} points a game`);
      const f = own === 'h' ? fh : fa;
      if (f.n >= 3) L_.push(`${tag(edge(f.pts, (own === 'h' ? fa : fh).pts) ? 'up' : '', edge(f.pts, (own === 'h' ? fa : fh).pts) ? 'Edge' : 'Form')} ${f.w}W ${f.d}D ${f.l}L in the last ${f.n}${f.latest ? `, latest ${lastOf(f.latest)}` : ''}`);
      const v = isHome ? hHome : aAway;
      if (v) L_.push(`${tag('', isHome ? 'Home' : 'Away')} ${v.w}-${v.d}-${v.l} in their last ${v.n} ${isHome ? 'home' : 'away'} games, ${f1(v.gf / v.n)} scored and ${f1(v.ga / v.n)} conceded`);
      else if (row) L_.push(`${tag('', 'Goals')} ${f1(row.gf / row.p)} scored and ${f1(row.ga / row.p)} conceded per game this season`);
      const r = own === 'h' ? rH : rA;
      if (r.prev) L_.push(`${tag(r.prev.days <= 3 ? 'warn' : '', 'Rest')} ${r.prev.days} day${r.prev.days == 1 ? '' : 's'} since ${outcome(r.prev) === 'won' ? 'a win' : outcome(r.prev) === 'lost' ? 'a defeat' : 'a draw'} ${r.prev.home ? 'v' : 'at'} ${esc(r.prev.opp)}`);
      if (H && H.n >= 3) { const w = own === 'h' ? H.hw : H.aw; L_.push(`${tag(w > (own === 'h' ? H.aw : H.hw) ? 'up' : '', 'History')} ${w} win${w == 1 ? '' : 's'} in the last ${H.n} meetings`); }
      return `<div class="rd-side"><h3>${esc(name)}${isHome ? ' <small>home</small>' : ' <small>away</small>'}</h3><ul>${L_.slice(0, 5).map((x) => `<li>${x}</li>`).join('')}</ul></div>`;
    };
    const swing = [S.market(), S.goals(), S.news()].filter(Boolean).join(' ');
    body = `<div class="rd-camps">${side(h, 'h', 'a', true)}${side(a, 'a', 'h', false)}</div>${swing ? `<div class="rd-swing"><b>The swing factor</b><p>${swing}</p></div>` : ''}`;
  }
  if (!body || body.replace(/<[^>]+>/g, '').trim().split(/\s+/).length < 90) return '';
  return `<section class="mx-card mx-read rd-${layout}" id="read"><h2>${title}</h2>${strip}${body}<p class="mut">Written from our own table, results, odds and fixture records. It is analysis, not betting advice. 18+ only; please <a href="responsible-gambling.html">gamble responsibly</a>.</p></section>`;
}
