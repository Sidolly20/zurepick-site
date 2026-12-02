// lab.js: ZurePick Pick Lab. One slip, twelve layouts. Uses ai-engine.js for the picking rules and the
// site's own saved data (odds, tables, head-to-head, results, crests). No server, no paid service.
import * as E from './ai-engine.js';
import { teamKey } from './teams.js';

const TZ = 'Africa/Lagos';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dk = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(t);
const hm = (i) => new Date(i).toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
const DATE = { today: dk(Date.now()), tomorrow: dk(Date.now() + 864e5) };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const f2 = (n) => (Number.isFinite(+n) ? (+n).toFixed(2) : '–');
const root = $('#lab');
if (!root) throw new Error('lab root missing');
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};

const VIEWS = [
  ['ticket', 'Ticket', '🎟'], ['pitch', 'Pitch', '⚽'], ['timeline', 'Timeline', '🕒'], ['matrix', 'Heat grid', '▦'],
  ['ladder', 'Ladder', '📶'], ['duel', 'Duels', '⚔'], ['stories', 'Stories', '📱'], ['versions', 'Versions', '⚖'],
  ['leagues', 'Leagues', '🌍'], ['tower', 'Odds tower', '🗼'], ['sim', 'Simulator', '🎲'], ['poster', 'Poster', '🖼'],
];
const LEVELS = [['Careful', 'Shorter prices, higher chances'], ['Balanced', 'The middle road'], ['Bold', 'Fewer games, bigger prices']];

const S = {
  day: 'today', target: 3, level: 1, markets: [], view: 'ticket', locked: [], banned: [], slip: null, err: '',
  ms: { today: [], tomorrow: [] }, loaded: false, sel: null, saved: store.get('zp_lab_saved', []), seed: 0, fresh: false,
  stake: store.get('zp_lab_stake', 1000), simSeed: 1, savedOpen: false, grades: {},
};
if (!Array.isArray(S.saved)) S.saved = [];
const D = { pre: {}, h2h: {}, crests: {}, prev: {}, res: null, formIdx: null };

/* ---------- data ---------- */
const J = async (u, o) => { try { const r = await fetch(u, o); return r.ok ? await r.json() : null; } catch { return null; } };
async function loadAll() {
  const [t, tm, pre, h2h, cr, pv] = await Promise.all([
    J(`data/${DATE.today}.json`, { cache: 'no-store' }), J(`data/${DATE.tomorrow}.json`, { cache: 'no-store' }),
    J('data/prematch.json'), J('data/h2h.json'), J('data/crests.json'), J('data/previews.json'),
  ]);
  S.ms.today = (t && t.matches) || []; S.ms.tomorrow = (tm && tm.matches) || [];
  D.pre = pre || {}; D.h2h = h2h || {}; D.crests = cr || {}; D.prev = pv || {};
  S.loaded = true;
  const up = (d) => upcoming(d).length;
  if (up('today') < 4 && up('tomorrow') > up('today')) S.day = 'tomorrow';
}
async function loadResults() {
  if (D.formIdx || D.resLoading) return;
  D.resLoading = true;
  const r = await J('data/results.json'); D.res = r || {};
  const idx = new Map();
  for (const v of Object.values(D.res)) {
    const [d, h, a, hg, ag] = v; if (hg == null || ag == null) continue;
    for (const [side, name] of [['h', h], ['a', a]]) {
      const k = teamKey(name); if (!idx.has(k)) idx.set(k, []);
      const gf = side === 'h' ? hg : ag, ga = side === 'h' ? ag : hg;
      idx.get(k).push({ d, r: gf > ga ? 'W' : gf < ga ? 'L' : 'D', gf, ga, vs: side === 'h' ? a : h, home: side === 'h' });
    }
  }
  for (const a of idx.values()) a.sort((x, y) => (x.d < y.d ? 1 : -1));
  D.formIdx = idx; D.resLoading = false;
  if (S.loaded) paint();
}
const upcoming = (day) => (S.ms[day] || []).filter((m) => m.st === 'NS' && Date.parse(m.d) > Date.now() && Array.isArray(m.o));
const formOf = (name) => (D.formIdx ? (D.formIdx.get(teamKey(name)) || []).slice(0, 5) : null);
function h2hOf(m) {
  const e = D.h2h[[teamKey(m.h), teamKey(m.a)].sort().join('|')]; if (!e || !e.list || !e.list.length) return null;
  const hk = teamKey(m.h); let w = 0, d = 0, l = 0, goals = 0;
  for (const x of e.list) { const hh = teamKey(x[1]) === hk, hg = hh ? x[3] : x[4], ag = hh ? x[4] : x[3]; goals += hg + ag; hg > ag ? w++ : hg < ag ? l++ : d++; }
  return { n: e.list.length, w, d, l, avg: goals / e.list.length };
}
const tableOf = (m) => D.pre[m.id] || null;

/* ---------- little visual helpers ---------- */
const hue = (n) => { let h = 0; for (const c of teamKey(n)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const mono = (n) => `<span class="lb-mono" style="--h:${hue(n)}" aria-hidden="true">${esc(String(n || '?').replace(/[^A-Za-zÀ-ÿ]/g, '').slice(0, 2).toUpperCase() || '?')}</span>`;
const crest = (n) => { const u = D.crests[teamKey(n)]; return u ? `<img class="lb-crest" src="${esc(u)}" alt="" loading="lazy" data-n="${esc(n)}">` : mono(n); };
document.addEventListener('error', (e) => { const t = e.target; if (t && t.tagName === 'IMG' && t.classList.contains('lb-crest')) t.outerHTML = mono(t.dataset.n); }, true);
const gid = (g) => E.gid(g);
const tone = (c) => (c >= 75 ? 'hi' : c >= 62 ? 'mid' : 'lo');
const dots = (arr) => (arr && arr.length ? arr.map((x) => `<i class="fd ${x.r}" title="${x.r} ${x.gf}-${x.ga} v ${esc(x.vs)}">${x.r}</i>`).join('') : '<em class="lb-mute">no recent results</em>');
const slipOdds = () => (S.slip ? E.product(S.slip.legs) : 0);
const slipChance = () => (S.slip ? E.chance(S.slip.legs) * 100 : 0);
const health = (ls) => { if (!ls.length) return ['none', '–']; const w = Math.min(...ls.map((g) => g.c)), c = E.chance(ls) * 100; return w >= 72 && c >= 25 ? ['solid', 'Solid'] : w >= 60 && c >= 12 ? ['fair', 'Fair'] : ['long', c < 8 ? 'Long shot' : 'Stretch']; };
const ordered = (ls) => ls.slice().sort((a, b) => Date.parse(a.m.d) - Date.parse(b.m.d));
const seeded = (seed) => { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
const keyHash = (ls) => { let h = 2166136261; for (const ch of E.slipKey(ls)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; };

/* ---------- building ---------- */
function solve({ ms, target, markets, locked, banned, level, shuffle, avoid, rng = Math.random }) {
  const p = E.plan(target, markets.length > 0);
  const avg = [1.25, 1.45, 1.9][level];
  const maxL = Math.max(1, Math.min(15, level === 0 ? p.max : Math.ceil(Math.log(target) / Math.log(avg)) + (level === 1 ? 1 : 0)));
  const floors = level === 0 ? p.floors : level === 1 ? [74, 70, 66, 62] : [68, 64, 60, 56];
  const used = new Set([...locked.map(gid), ...banned.map(String)]);
  const have = E.product(locked);
  if (locked.length && have > p.ranges[1][1]) return { error: 'over' };
  if (locked.length && have >= p.ranges[1][0]) return { legs: locked.slice() };
  const maxLeft = Math.max(maxL, locked.length + 2) - locked.length, minL = level === 2 ? 1 : Math.max(1, p.min - locked.length);
  let same = null;
  for (const floor of floors) {
    const pool = E.cap(E.legs(ms, floor, markets).filter((g) => !used.has(gid(g))));
    if (!pool.length) continue;
    for (const bump of [0, 2, 4]) {
      for (const [lo, hi] of p.ranges) {
        for (let t = 0; t < (shuffle ? 5 : 1); t++) {
          const r = E.dpPick(pool, lo / have, hi / have, Math.min(15, maxLeft + bump), minL, shuffle, rng);
          if (!r) break;
          const all = [...locked, ...r.legs];
          if (!shuffle || E.slipKey(all) !== avoid) return { legs: all };
          same = same || { legs: all };
        }
      }
      if (same) break;
    }
  }
  return same || { error: 'none' };
}
const pool = () => upcoming(S.day);
function build(shuffle) {
  const ms = pool();
  if (!ms.length) { S.slip = null; S.err = 'There are no games with odds left for this day. Try the other day.'; return; }
  const lockedLegs = (S.slip ? S.slip.legs : []).filter((g) => S.locked.includes(gid(g)));
  const r = solve({ ms, target: +S.target, markets: S.markets, locked: lockedLegs, banned: S.banned, level: S.level, shuffle, avoid: S.slip ? E.slipKey(S.slip.legs) : '' });
  if (r.error === 'over') { S.err = 'Your locked picks already pass that target. Unlock one or raise the target.'; return; }
  if (r.error) { S.slip = null; S.err = 'No safe slip fits that target and those filters. Try another day, a lower target or more markets.'; return; }
  S.slip = { legs: r.legs }; S.err = ''; S.fresh = true; S.simSeed = keyHash(r.legs);
}

/* ---------- saved slips ---------- */
function slipText() {
  if (!S.slip) return '';
  const ls = ordered(S.slip.legs);
  return ['ZurePick Pick Lab slip', ...ls.map((g, i) => `${i + 1}. ${g.m.h} v ${g.m.a}: ${g.lb} @ ${f2(g.od)} (${Math.round(g.c)}%)`), `Total odds ${f2(slipOdds())} · chance ${slipChance().toFixed(1)}%`, 'Estimates, not guarantees. 18+ · Bet responsibly.', 'https://zurepick.com/pick-lab.html'].join('\n');
}
function saveSlip() {
  if (!S.slip) return;
  S.saved.unshift({ id: Date.now(), at: Date.now(), odds: +slipOdds().toFixed(2), chance: +slipChance().toFixed(1), legs: S.slip.legs.map((g) => ({ id: g.m.id, k: g.k, i: g.i, od: g.od, c: Math.round(g.c), lb: g.lb, h: g.m.h, a: g.m.a, d: g.m.d, lg: g.m.lg })) });
  S.saved = S.saved.slice(0, 40); store.set('zp_lab_saved', S.saved); toast('Saved. Open "My slips" to see results after full time.'); paint();
}
async function gradeSaved() {
  const dates = [...new Set(S.saved.flatMap((s) => s.legs.map((l) => dk(Date.parse(l.d)))))].filter((d) => d <= DATE.tomorrow).slice(-6);
  const days = {};
  await Promise.all(dates.map(async (d) => { const j = d === DATE.today ? { matches: S.ms.today } : d === DATE.tomorrow ? { matches: S.ms.tomorrow } : await J(`data/${d}.json`, { cache: 'no-store' }); days[d] = (j && j.matches) || []; }));
  const byId = new Map(Object.values(days).flat().map((m) => [String(m.id), m]));
  S.grades = {};
  for (const s of S.saved) { const g = s.legs.map((l) => E.grade({ k: l.k, i: l.i }, byId.get(String(l.id)))); S.grades[s.id] = { legs: g, status: E.slipStatus(g) }; }
}

/* ---------- toast ---------- */
function toast(msg) {
  let t = $('#lbToast'); if (!t) { t = document.createElement('div'); t.id = 'lbToast'; t.className = 'lb-toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2600);
}

/* ---------- extra numbers for the heat grid, duels and tower ---------- */
const CELLS = [['1', 'o', 0], ['X', 'o', 1], ['2', 'o', 2], ['1X', 'dc', 0], ['X2', 'dc', 2], ['O1.5', 'o15', 0], ['O2.5', 'ou', 0], ['U2.5', 'ou', 1], ['GG', 'bt', 0], ['NG', 'bt', 1]];
function chancesOf(m) {
  const out = {}, ok = (a) => Array.isArray(a) && a.length > 1 && a.every((x) => x > 1);
  if (ok(m.o)) { const q = E.nm(m.o); out['o0'] = q[0]; out['o1'] = q[1]; out['o2'] = q[2]; out['dc0'] = q[0] + q[1]; out['dc2'] = q[1] + q[2]; }
  for (const k of ['o15', 'ou', 'bt']) if (ok(m[k])) { const q = E.nm(m[k]); out[k + '0'] = q[0]; out[k + '1'] = q[1]; }
  return out;
}
const formPts = (a) => (a ? a.reduce((t, x) => t + (x.r === 'W' ? 3 : x.r === 'D' ? 1 : 0), 0) : null);
const fmtPct = (c) => `${Math.round(c)}%`;
const ring = (c, size = 56) => `<svg class="lb-ring ${tone(c)}" viewBox="0 0 40 40" width="${size}" height="${size}" role="img" aria-label="${Math.round(c)} percent"><circle cx="20" cy="20" r="16" pathLength="100"/><circle class="v" cx="20" cy="20" r="16" pathLength="100" style="--p:${Math.min(100, c)}"/><text x="20" y="24" text-anchor="middle">${Math.round(c)}</text></svg>`;
const pairHead = (m, s = '') => `<span class="lb-pair ${s}">${crest(m.h)}${crest(m.a)}</span>`;
const lock = (g) => S.locked.includes(gid(g));
const acts = (g) => `<span class="tk-act"><button type="button" class="lb-ic${lock(g) ? ' on' : ''}" data-lock="${esc(gid(g))}" aria-pressed="${lock(g)}" aria-label="${lock(g) ? 'Unlock' : 'Lock'} this pick" title="Lock">${lock(g) ? '🔒' : '🔓'}</button><button type="button" class="lb-ic" data-swap="${esc(gid(g))}" aria-label="Swap this game" title="Swap">⇄</button><button type="button" class="lb-ic" data-rm="${esc(gid(g))}" aria-label="Remove this game" title="Remove">✕</button></span>`;
const emptyView = () => `<div class="lb-empty"><b>${esc(S.err || 'Build a slip to see it here.')}</b><p>Set your target odds above and tap Build slip.</p></div>`;

/* ---------- the twelve layouts ---------- */
const V = {};
V.ticket = (ls) => {
  const ret = (+S.stake || 0) * slipOdds();
  return `<ol class="tk">${ordered(ls).map((g, i) => `<li class="tk-row${lock(g) ? ' locked' : ''}" style="--i:${i}"><button type="button" class="tk-main" data-open="${esc(gid(g))}"><span class="tk-n">${i + 1}</span>${pairHead(g.m)}<span class="tk-t"><b>${esc(g.m.h)} v ${esc(g.m.a)}</b><i>${esc(g.lb)} · ${hm(g.m.d)}</i></span><span class="tk-o"><b>${f2(g.od)}</b><em class="${tone(g.c)}">${fmtPct(g.c)}</em></span></button>${acts(g)}</li>`).join('')}</ol>
  <div class="stake"><label for="lbStake">Stake</label><input id="lbStake" type="number" min="0" step="100" inputmode="decimal" value="${esc(S.stake)}"><div><small>Possible return</small><b id="lbRet">${Math.round(ret).toLocaleString('en')}</b></div></div>
  <p class="lb-note">If it loses, the stake is gone. Only use money you can afford to lose.</p>`;
};
V.pitch = (ls) => {
  const s = ls.slice().sort((a, b) => b.c - a.c), keeper = s[0], rest = s.slice(1);
  const rows = []; let left = rest.length; const nr = Math.ceil(rest.length / 4);
  for (let r = 0; r < nr; r++) { const take = Math.ceil(left / (nr - r)); rows.push(rest.splice(0, take)); left -= take; }
  const pos = [{ g: keeper, x: 50, y: rows.length ? 86 : 50 }];
  rows.forEach((row, ri) => row.forEach((g, ci) => pos.push({ g, x: ((ci + 1) * 100) / (row.length + 1), y: rows.length === 1 ? 52 : 70 - (ri * 52) / Math.max(1, rows.length - 1) })));
  return `<div class="pitch" role="group" aria-label="Your slip as a team sheet"><svg viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true"><rect x="2" y="2" width="96" height="136" rx="3"/><line x1="2" y1="70" x2="98" y2="70"/><circle cx="50" cy="70" r="13"/><rect x="24" y="2" width="52" height="22"/><rect x="38" y="2" width="24" height="9"/><rect x="24" y="116" width="52" height="22"/><rect x="38" y="129" width="24" height="9"/></svg>
  ${pos.map((p, i) => `<button type="button" class="pt ${tone(p.g.c)}" style="left:${p.x}%;top:${p.y}%;--i:${i}" data-open="${esc(gid(p.g))}" aria-label="${esc(p.g.m.h)} v ${esc(p.g.m.a)}, ${esc(p.g.lb)}, odds ${f2(p.g.od)}"><span class="pt-c">${crest(p.g.lb.toLowerCase().includes('away') || p.g.lb.startsWith('Draw or away') ? p.g.m.a : p.g.m.h)}</span><b>${f2(p.g.od)}</b><small>${esc(p.g.lb)}</small>${i === 0 ? '<u>Banker</u>' : ''}</button>`).join('')}</div>
  <p class="lb-note">Your safest game plays at the back. The shakiest ones lead the attack. Tap a player for the details.</p>`;
};
V.timeline = (ls) => `<ol class="tl">${ordered(ls).map((g, i) => `<li style="--i:${i};--s:${14 + g.c / 6}px" class="${tone(g.c)}"><time>${hm(g.m.d)}</time><span class="tl-dot" aria-hidden="true"></span><button type="button" class="tl-card" data-open="${esc(gid(g))}">${pairHead(g.m)}<span><b>${esc(g.m.h)} v ${esc(g.m.a)}</b><i>${esc(g.m.lg)}</i><em>${esc(g.lb)}</em></span><strong>${f2(g.od)}<small>${fmtPct(g.c)}</small></strong></button></li>`).join('')}</ol><p class="lb-note">Games in kick-off order. A bigger dot means a stronger chance.</p>`;
V.matrix = (ls) => `<div class="mx-wrap"><table class="mx"><thead><tr><th>Game</th>${CELLS.map((c) => `<th>${c[0]}</th>`).join('')}</tr></thead><tbody>${ordered(ls).map((g) => { const ch = chancesOf(g.m); return `<tr><th><button type="button" class="mx-g" data-open="${esc(gid(g))}">${esc(g.m.h)} <i>v</i> ${esc(g.m.a)}</button></th>${CELLS.map(([n, k, i]) => { const v = ch[k + i], pick = g.k === k && g.i === i; return v == null ? '<td class="na">–</td>' : `<td class="${pick ? 'pick' : ''}" style="--a:${(v * 0.9).toFixed(2)}">${Math.round(v * 100)}</td>`; }).join('')}</tr>`; }).join('')}</tbody></table></div><p class="lb-note">Every market's chance for each game, margin removed. Your pick is outlined.</p>`;
V.ladder = (ls) => `<ol class="ld">${ls.slice().sort((a, b) => b.c - a.c).map((g, i, a) => `<li style="--i:${i}" class="${tone(g.c)}"><button type="button" data-open="${esc(gid(g))}"><span class="ld-n">${i + 1}</span><span class="ld-t"><b>${esc(g.m.h)} v ${esc(g.m.a)}</b><i>${esc(g.lb)} @ ${f2(g.od)}</i></span><span class="ld-b"><i style="--w:${g.c}%"></i></span><strong>${fmtPct(g.c)}</strong>${i === a.length - 1 && a.length > 1 ? '<u>Weakest</u>' : ''}</button></li>`).join('')}<li class="ld-cut" aria-hidden="true"><span>70% line</span></li></ol><p class="lb-note">Strongest to weakest. The dashed line marks 70%.</p>`;
function duelRow(label, hv, av, f = (x) => x, low = false) {
  if (hv == null || av == null) return '';
  const tot = hv + av || 1, hw = low ? av / tot : hv / tot;
  return `<div class="du-r"><b>${f(hv)}</b><div class="du-bar"><i style="--w:${(hw * 100).toFixed(0)}%"></i><span>${label}</span></div><b>${f(av)}</b></div>`;
}
function duelHtml(g) {
  const m = g.m, t = tableOf(m), fh = formOf(m.h), fa = formOf(m.a), H = h2hOf(m);
  const rows = [];
  if (t && t.h && t.a) rows.push(duelRow('Table', t.h.pos, t.a.pos, (x) => `${x}`, true), duelRow('Points per game', t.h.p ? +(t.h.pts / t.h.p).toFixed(2) : null, t.a.p ? +(t.a.pts / t.a.p).toFixed(2) : null), duelRow('Goals for per game', t.h.p ? +(t.h.gf / t.h.p).toFixed(1) : null, t.a.p ? +(t.a.gf / t.a.p).toFixed(1) : null), duelRow('Goals against per game', t.h.p ? +(t.h.ga / t.h.p).toFixed(1) : null, t.a.p ? +(t.a.ga / t.a.p).toFixed(1) : null, (x) => x, true));
  if (fh && fa && fh.length && fa.length) rows.push(duelRow('Form points (last 5)', formPts(fh), formPts(fa)));
  const body = rows.join('');
  return `<div class="du-form"><div>${dots(fh)}</div><div>${dots(fa)}</div></div>${body}${H ? `<div class="du-h2h"><span>Head-to-head, last ${H.n}</span><div><i class="w" style="flex:${H.w || 0.05}">${H.w}</i><i class="d" style="flex:${H.d || 0.05}">${H.d}</i><i class="l" style="flex:${H.l || 0.05}">${H.l}</i></div><small>${esc(m.h)} wins · draws · ${esc(m.a)} wins · ${H.avg.toFixed(1)} goals a game</small></div>` : ''}${!body && !H && !(fh && fh.length) ? '<p class="lb-mute">No table or history data for this game yet.</p>' : ''}`;
}
V.duel = (ls) => `<ul class="du">${ordered(ls).map((g, i) => `<li style="--i:${i}"><button type="button" class="du-h" data-open="${esc(gid(g))}">${crest(g.m.h)}<span><b>${esc(g.m.h)}</b> v <b>${esc(g.m.a)}</b><i>${esc(g.lb)} · ${f2(g.od)} · ${fmtPct(g.c)}</i></span>${crest(g.m.a)}</button>${duelHtml(g)}</li>`).join('')}</ul>${D.formIdx ? '' : '<p class="lb-note">Loading recent form…</p>'}`;
V.stories = (ls) => `<div class="st" id="lbStories" tabindex="0" aria-label="Swipe through your games">${ordered(ls).map((g, i) => { const m = g.m, fh = formOf(m.h), fa = formOf(m.a), t = tableOf(m), H = h2hOf(m), pv = D.prev[m.id]; return `<article class="st-c ${tone(g.c)}" style="--i:${i}"><p class="st-lg">${esc(m.lg)} · ${hm(m.d)}</p><div class="st-vs"><div>${crest(m.h)}<b>${esc(m.h)}</b>${t && t.h ? `<small>#${t.h.pos} · ${t.h.pts} pts</small>` : ''}</div><i>v</i><div>${crest(m.a)}<b>${esc(m.a)}</b>${t && t.a ? `<small>#${t.a.pos} · ${t.a.pts} pts</small>` : ''}</div></div><div class="st-pick"><span>${esc(g.lb)}</span><strong>${f2(g.od)}</strong>${ring(g.c, 64)}</div><div class="du-form"><div>${dots(fh)}</div><div>${dots(fa)}</div></div>${H ? `<div class="du-h2h"><span>Last ${H.n} meetings</span><div><i class="w" style="flex:${H.w || 0.05}">${H.w}</i><i class="d" style="flex:${H.d || 0.05}">${H.d}</i><i class="l" style="flex:${H.l || 0.05}">${H.l}</i></div></div>` : ''}<div class="st-act"><button type="button" class="lb-btn" data-open="${esc(gid(g))}">Details</button>${pv ? `<a class="lb-btn ghost" href="${esc(pv)}">Match preview</a>` : ''}</div></article>`; }).join('')}</div><div class="st-dots" id="lbDots">${ls.map((_, i) => `<i${i === 0 ? ' class="on"' : ''}></i>`).join('')}</div>`;
let VERS = { key: '', list: [] };
function versions() {
  const key = [S.day, S.target, S.markets.join(), pool().length].join('|');
  if (VERS.key !== key) VERS = { key, list: [0, 1, 2].map((lv) => solve({ ms: pool(), target: +S.target, markets: S.markets, locked: [], banned: [], level: lv, shuffle: false, avoid: '' })) };
  return VERS.list;
}
V.versions = () => `<div class="vs">${versions().map((r, lv) => { const ls = r.legs; const [hk, hw] = health(ls || []); return `<section class="vs-c lv${lv}${S.level === lv ? ' on' : ''}"><h3>${LEVELS[lv][0]}</h3><p>${LEVELS[lv][1]}</p>${ls ? `<ul>${ordered(ls).map((g) => `<li><b>${esc(g.m.h)} v ${esc(g.m.a)}</b><i>${esc(g.lb)}</i><span>${f2(g.od)}</span></li>`).join('')}</ul><div class="vs-t"><div><small>Odds</small><b>${f2(E.product(ls))}</b></div><div><small>Chance</small><b>${(E.chance(ls) * 100).toFixed(1)}%</b></div><div><small>Games</small><b>${ls.length}</b></div></div><span class="hl ${hk}">${hw}</span><button type="button" class="lb-btn" data-use="${lv}">Use this one</button>` : '<p class="lb-mute">Nothing fits at this style.</p>'}</section>`; }).join('')}</div><p class="lb-note">Same target, three styles. Careful uses more short-priced games. Bold uses fewer, bigger ones.</p>`;
const tabNote = (m) => { const t = tableOf(m); return t && t.h && t.a ? ' · #' + t.h.pos + ' v #' + t.a.pos + ' in the table' : ''; };
const lgRow = (g) => '<button type="button" class="lg-r" data-open="' + esc(gid(g)) + '">' + pairHead(g.m) + '<span><b>' + esc(g.m.h) + ' v ' + esc(g.m.a) + '</b><i>' + esc(g.lb) + tabNote(g.m) + '</i></span><strong>' + f2(g.od) + '</strong></button>';
V.leagues = (ls) => {
  const by = new Map(); ordered(ls).forEach((g) => { const k = g.m.lg || 'Other'; by.set(k, [...(by.get(k) || []), g]); });
  return '<div class="lg">' + [...by].map(([n, a], i) => '<section style="--i:' + i + '"><h3>' + esc(n) + '<small>' + a.length + ' game' + (a.length === 1 ? '' : 's') + '</small></h3>' + a.map(lgRow).join('') + '</section>').join('') + '</div>';
};
V.tower = (ls) => {
  const s = ls.slice().sort((a, b) => b.c - a.c); let o = 1, c = 1; const pts = s.map((g) => { o *= g.od; c *= g.c / 100; return { o, c: c * 100, g }; });
  const W = 360, H = 230, pad = 28, n = pts.length, bw = Math.min(46, (W - pad * 2) / n - 8), maxL = Math.log(Math.max(2, o)), x = (i) => pad + ((i + 0.5) * (W - pad * 2)) / n;
  const bars = pts.map((p, i) => { const h = ((Math.log(p.o) / maxL) * (H - 70)) + 6; return `<g style="--i:${i}"><rect class="tw-b" x="${(x(i) - bw / 2).toFixed(1)}" y="${(H - 30 - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="5"/><text class="tw-o" x="${x(i).toFixed(1)}" y="${(H - 34 - h).toFixed(1)}" text-anchor="middle">${f2(p.o)}</text><text class="tw-n" x="${x(i).toFixed(1)}" y="${H - 12}" text-anchor="middle">${i + 1}</text></g>`; }).join('');
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${(H - 30 - (p.c / 100) * (H - 70) - 6).toFixed(1)}`).join(' ');
  return `<svg class="tw" viewBox="0 0 ${W} ${H}" role="img" aria-label="Total odds rise and chance falls as games are added">${bars}<path class="tw-l" d="${line}" pathLength="100"/>${pts.map((p, i) => `<circle class="tw-p" cx="${x(i).toFixed(1)}" cy="${(H - 30 - (p.c / 100) * (H - 70) - 6).toFixed(1)}" r="4"/>`).join('')}</svg>
  <ul class="tw-k"><li><i class="b"></i>Total odds so far</li><li><i class="l"></i>Chance of all landing</li></ul>
  <ol class="tw-l2">${pts.map((p, i) => `<li><b>${i + 1}. ${esc(p.g.m.h)} v ${esc(p.g.m.a)}</b><span>${f2(p.o)} odds · ${p.c.toFixed(1)}% chance</span></li>`).join('')}</ol><p class="lb-note">Each game multiplies the odds and shrinks the chance. Order: strongest first.</p>`;
};
V.sim = (ls) => {
  const r = seeded(S.simSeed), tick = [], hist = new Array(ls.length + 1).fill(0); let won = 0;
  for (let t = 0; t < 100; t++) { const hit = ls.map((g) => r() * 100 < g.c), n = hit.filter(Boolean).length; hist[n]++; tick.push({ w: n === ls.length, n }); if (n === ls.length) won++; }
  const mx = Math.max(...hist, 1);
  return `<div class="sm-g" role="img" aria-label="${won} of 100 simulated slips landed">${tick.map((t, i) => `<i class="${t.w ? 'w' : 'l'}${calm ? '' : ' pop'}" style="--i:${i}"></i>`).join('')}</div>
  <p class="sm-s"><b>${won} of 100</b> slips landed in this run. The estimated chance is ${slipChance().toFixed(1)}%.</p>
  <h3 class="lb-h3">How many games landed</h3><div class="sm-h">${hist.map((n, i) => `<div class="${i === ls.length ? 'all' : ''}" style="--h:${(n / mx) * 100}%"><i></i><b>${n}</b><small>${i}</small></div>`).join('')}</div>
  <button type="button" class="lb-btn" data-act="resim">Run 100 more</button><p class="lb-note">Each game lands by its estimated chance, treated as independent. A picture of the odds, not a forecast.</p>`;
};
V.poster = () => `<div class="po"><img id="lbPoster" alt="Share poster for your slip" width="270" height="338"><div class="po-a"><button type="button" class="lb-btn" data-act="posterShare">Share picture</button><a class="lb-btn ghost" id="lbPosterDl" download="zurepick-slip.png" href="#">Download</a></div></div><p class="lb-note">A picture for WhatsApp status. It carries the odds and chance, never a guarantee.</p>`;

/* ---------- poster picture ---------- */
function posterUrl() {
  const ls = ordered(S.slip.legs), W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0b5535'); g.addColorStop(1, '#0f6b45'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 4; x.strokeRect(40, 40, W - 80, H - 80); x.beginPath(); x.moveTo(40, H / 2); x.lineTo(W - 40, H / 2); x.stroke(); x.beginPath(); x.arc(W / 2, H / 2, 150, 0, 7); x.stroke();
  const f = 'system-ui,-apple-system,"Segoe UI",sans-serif'; x.fillStyle = '#fff'; x.font = `800 54px ${f}`; x.fillText('ZurePick', 80, 130); x.font = `600 30px ${f}`; x.fillStyle = 'rgba(255,255,255,.8)'; x.fillText('Pick Lab slip', 80, 176);
  x.fillStyle = '#fff'; x.beginPath(); x.roundRect(70, 215, W - 140, 770, 28); x.fill();
  let y = 285; ls.slice(0, 8).forEach((l, i) => {
    x.fillStyle = `hsl(${hue(l.m.h)} 55% 42%)`; x.beginPath(); x.arc(120, y - 10, 30, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = `800 26px ${f}`; x.textAlign = 'center'; x.fillText(String(l.m.h).replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase(), 120, y - 1); x.textAlign = 'left';
    x.fillStyle = '#0d1a14'; x.font = `700 33px ${f}`; let t = `${l.m.h} v ${l.m.a}`; while (x.measureText(t).width > 560 && t.length > 6) t = t.slice(0, -2); x.fillText(t === `${l.m.h} v ${l.m.a}` ? t : t + '…', 175, y - 10);
    x.fillStyle = '#5b6b63'; x.font = `500 28px ${f}`; x.fillText(`${l.lb} · ${hm(l.m.d)}`, 175, y + 28);
    x.textAlign = 'right'; x.fillStyle = '#0f6b45'; x.font = `800 44px ${f}`; x.fillText(f2(l.od), W - 110, y + 6); x.fillStyle = '#5b6b63'; x.font = `600 24px ${f}`; x.fillText(`${Math.round(l.c)}%`, W - 110, y + 36); x.textAlign = 'left'; y += 90;
  });
  if (ls.length > 8) { x.fillStyle = '#5b6b63'; x.font = `600 28px ${f}`; x.fillText(`+ ${ls.length - 8} more`, 175, y - 20); }
  x.fillStyle = '#fff'; x.font = `700 32px ${f}`; x.fillText('TOTAL ODDS', 80, 1075); x.font = `800 120px ${f}`; x.fillText(f2(slipOdds()), 80, 1190); x.font = `700 32px ${f}`; x.fillText('CHANCE', 560, 1075); x.font = `800 120px ${f}`; x.fillText(`${slipChance().toFixed(1)}%`, 560, 1190);
  x.fillStyle = 'rgba(255,255,255,.75)'; x.font = `500 25px ${f}`; x.fillText('Estimates, not guarantees. 18+ · Bet responsibly.   zurepick.com', 80, 1280);
  return c.toDataURL('image/png');
}
const b64blob = (u) => { const [h, b] = u.split(','), bin = atob(b), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: /:(.*?);/.exec(h)[1] }); };

/* ---------- shell ---------- */
const count = (d) => upcoming(d).length;
function ctl() {
  $('#lbCtl').innerHTML = `<div class="lb-row"><div class="lb-seg" role="group" aria-label="Day">${['today', 'tomorrow'].map((d) => `<button type="button" aria-pressed="${S.day === d}" data-day="${d}">${d === 'today' ? 'Today' : 'Tomorrow'} <b>${count(d)}</b></button>`).join('')}</div>
  <div class="lb-tgt"><label for="lbTarget">Target odds</label><input id="lbTarget" inputmode="decimal" autocomplete="off" value="${esc(S.target)}"><div class="lb-q">${[2, 3, 5, 10, 20, 50].map((v) => `<button type="button" class="${+S.target === v ? 'on' : ''}" data-q="${v}">${v}</button>`).join('')}</div></div></div>
  <div class="lb-row"><div class="lb-seg three" role="group" aria-label="Style">${LEVELS.map((l, i) => `<button type="button" aria-pressed="${S.level === i}" data-lv="${i}" title="${l[1]}">${l[0]}</button>`).join('')}</div>
  <div class="lb-chips" role="group" aria-label="Markets">${E.MARKETS.map(([k, n]) => `<button type="button" class="${S.markets.includes(k) ? 'on' : ''}" aria-pressed="${S.markets.includes(k)}" data-mk="${k}">${n}</button>`).join('')}</div></div>
  <button type="button" class="lb-btn go" data-act="build">Build slip</button>`;
}
function paint() {
  if (!S.loaded) { $('#lbStage').innerHTML = '<div class="lb-empty"><div class="lb-dots"><i></i><i></i><i></i></div><b>Loading today\'s games…</b></div>'; return; }
  const ls = S.slip ? S.slip.legs : [];
  const [hk, hw] = health(ls), o = slipOdds(), ch = slipChance();
  $('#lbHero').innerHTML = ls.length ? `<div class="hero-o"><small>Total odds</small><b id="lbOdds" data-to="${o.toFixed(2)}">${f2(o)}</b></div><div class="hero-c">${ring(Math.min(100, ch), 62)}<small>chance</small></div><div class="hero-n"><b>${ls.length}</b><small>game${ls.length === 1 ? '' : 's'}</small></div><span class="hl ${hk}">${hw}</span>` : `<p class="hero-e">${esc(S.err || 'Choose your target odds, then build a slip.')}</p>`;
  $$('#lbViews button').forEach((b) => { const on = b.dataset.view === S.view; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
  const fn = V[S.view];
  $('#lbStage').innerHTML = `<div class="lb-view v-${S.view}${S.fresh || S.viewChanged ? ' enter' : ''}">${ls.length || S.view === 'versions' ? fn(ls) : emptyView()}</div>`;
  $('#lbBar').hidden = !ls.length; $('#lbSavedN').textContent = S.saved.length ? ` (${S.saved.length})` : '';
  if (S.view === 'poster' && ls.length) { const u = posterUrl(); $('#lbPoster').src = u; $('#lbPosterDl').href = u; S.posterUrl = u; }
  if (S.view === 'stories') wireStories();
  if (S.fresh && !calm) { const el = $('#lbOdds'); if (el) { const to = +el.dataset.to, t0 = performance.now(); const step = (now) => { const p = Math.min(1, (now - t0) / 800); el.textContent = f2(1 + (to - 1) * (1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); } scan(); }
  S.fresh = false; S.viewChanged = false;
  if (S.view === 'duel' || S.view === 'stories') loadResults();
}
function scan() { const h = $('#lbHero'); h.classList.remove('scan'); void h.offsetWidth; h.classList.add('scan'); }
function wireStories() { const st = $('#lbStories'); if (!st) return; st.addEventListener('scroll', () => { const i = Math.round(st.scrollLeft / (st.firstElementChild.offsetWidth + 12)); $$('#lbDots i').forEach((d, j) => d.classList.toggle('on', j === i)); }, { passive: true }); }

function sheet(html, cls = '') {
  closeSheet(); const el = document.createElement('div'); el.className = 'lb-sheet ' + cls; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="lb-sheet-bg" data-act="closeSheet"></div><div class="lb-sheet-in"><button type="button" class="lb-x" data-act="closeSheet" aria-label="Close">×</button>${html}</div>`;
  root.append(el); requestAnimationFrame(() => el.classList.add('on')); const x = $('.lb-x', el); x && x.focus();
}
function closeSheet() { const e = $('.lb-sheet', root); if (e) e.remove(); }
function openLeg(id) {
  const g = (S.slip ? S.slip.legs : []).find((x) => gid(x) === id); if (!g) return; loadResults();
  const m = g.m, pv = D.prev[m.id];
  sheet(`<div class="dr-h">${pairHead(m, 'big')}<div><h3>${esc(m.h)} v ${esc(m.a)}</h3><p>${esc(m.lg)} · ${hm(m.d)}</p></div></div><div class="dr-p"><span>${esc(g.lb)}</span><strong>${f2(g.od)}</strong>${ring(g.c, 56)}</div><p class="lb-note">The bookmaker's price, with its margin removed, implies a ${Math.round(g.c)}% chance.</p>${duelHtml(g)}<div class="lb-row">${acts(g)}${pv ? `<a class="lb-btn ghost" href="${esc(pv)}">Match preview</a>` : ''}</div>`, 'leg');
}
async function openSaved() {
  sheet('<h3>My slips</h3><p class="lb-mute">Checking results…</p>', 'saved'); await gradeSaved(); if (!$('.lb-sheet.saved', root)) return;
  const stMap = { won: 'WON', lost: 'LOST', live: 'LIVE', wait: 'OPEN', check: 'CHECK', void: 'VOID' };
  sheet(`<h3>My slips</h3>${S.saved.length ? `<ul class="sv">${S.saved.map((s) => { const gr = S.grades[s.id] || { legs: [], status: 'wait' }; return `<li class="${gr.status}"><div class="sv-t"><b>${new Date(s.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · ${f2(s.odds)} odds · ${s.chance}%</b><u class="sv-s ${gr.status}">${stMap[gr.status] || 'OPEN'}</u></div><ul>${s.legs.map((l, i) => `<li><i class="g ${gr.legs[i] || 'wait'}"></i><span>${esc(l.h)} v ${esc(l.a)} · ${esc(l.lb)} @ ${f2(l.od)}</span></li>`).join('')}</ul><button type="button" class="lb-link" data-rmsave="${s.id}">Remove</button></li>`; }).join('')}</ul><p class="lb-note">Slips stay on this device. "Check" means the result needs a look, for example extra time.</p>` : '<p class="lb-mute">Nothing saved yet. Build a slip and tap Save.</p>'}`, 'saved');
}

/* ---------- actions ---------- */
function swapLeg(id) {
  if (!S.slip) return; const keep = S.slip.legs.filter((g) => gid(g) !== id);
  const r = solve({ ms: pool(), target: +S.target, markets: S.markets, locked: keep, banned: [...S.banned, id], level: S.level, shuffle: true, avoid: E.slipKey(S.slip.legs) });
  if (r.error || !r.legs) return toast('No other game fits that slot right now.');
  S.banned.push(id); S.slip = { legs: r.legs }; S.fresh = true; S.simSeed = keyHash(r.legs); toast('Swapped. Your other games stay.'); paint();
}
root.addEventListener('click', (e) => {
  const t = e.target.closest('button, a'); if (!t) return; const d = t.dataset;
  if (d.view) { S.view = d.view; S.viewChanged = true; history.replaceState(null, '', '#' + d.view); paint(); t.scrollIntoView({ inline: 'center', block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); return; }
  if (d.day) { S.day = d.day; S.locked = []; S.banned = []; S.slip = null; ctl(); build(false); return paint(); }
  if (d.q) { S.target = +d.q; ctl(); return; }
  if (d.lv != null) { S.level = +d.lv; ctl(); return; }
  if (d.mk) { const i = S.markets.indexOf(d.mk); i >= 0 ? S.markets.splice(i, 1) : S.markets.push(d.mk); ctl(); return; }
  if (d.open) return openLeg(d.open);
  if (d.lock) { const i = S.locked.indexOf(d.lock); i >= 0 ? S.locked.splice(i, 1) : S.locked.push(d.lock); paint(); const sh = $('.lb-sheet.leg', root); if (sh) openLeg(d.lock); return; }
  if (d.swap) { closeSheet(); return swapLeg(d.swap); }
  if (d.rm) { closeSheet(); S.banned.push(d.rm); S.locked = S.locked.filter((x) => x !== d.rm); S.slip.legs = S.slip.legs.filter((g) => gid(g) !== d.rm); if (!S.slip.legs.length) S.slip = null; S.simSeed = S.slip ? keyHash(S.slip.legs) : 1; return paint(); }
  if (d.use != null) { const r = versions()[+d.use]; if (r && r.legs) { S.slip = { legs: r.legs }; S.level = +d.use; S.locked = []; S.fresh = true; S.simSeed = keyHash(r.legs); S.view = 'ticket'; ctl(); paint(); } return; }
  if (d.rmsave) { S.saved = S.saved.filter((s) => String(s.id) !== d.rmsave); store.set('zp_lab_saved', S.saved); return openSaved(); }
  switch (d.act) {
    case 'build': { const v = parseFloat(String(($('#lbTarget') || {}).value || S.target).replace(',', '.')); if (!(v >= 1.5 && v <= 50)) { toast('Type odds between 1.5 and 50.'); return; } S.target = +v.toFixed(2); S.locked = []; S.banned = []; S.slip = null; build(false); ctl(); return paint(); }
    case 'shuffle': build(true); return paint();
    case 'save': return saveSlip();
    case 'copy': return navigator.clipboard ? navigator.clipboard.writeText(slipText()).then(() => toast('Copied. Paste it anywhere.'), () => toast('Could not copy.')) : toast('Could not copy here.');
    case 'saved': return openSaved();
    case 'closeSheet': return closeSheet();
    case 'resim': S.simSeed = (Math.random() * 4294967295) >>> 0; return paint();
    case 'posterShare': { try { const f = new File([b64blob(S.posterUrl)], 'zurepick-slip.png', { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [f] })) return navigator.share({ files: [f], text: 'ZurePick slip. Estimates, not guarantees. 18+' }).catch(() => {}); } catch { /* fall through */ } return toast('Sharing a picture is not supported here. Use Download.'); }
  }
});
root.addEventListener('input', (e) => { const t = e.target; if (t.id === 'lbTarget') { S.target = t.value; $$('.lb-q button', root).forEach((b) => b.classList.toggle('on', +b.dataset.q === parseFloat(t.value))); } if (t.id === 'lbStake') { S.stake = t.value; store.set('zp_lab_stake', t.value); const r = $('#lbRet'); if (r) r.textContent = Math.round((+t.value || 0) * slipOdds()).toLocaleString('en'); } });
root.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); if (e.key === 'Enter' && e.target.id === 'lbTarget') { e.preventDefault(); $('[data-act=build]', root).click(); } });
$('#lbViews').innerHTML = VIEWS.map(([k, n, i]) => `<button type="button" role="tab" data-view="${k}" aria-selected="false"><i aria-hidden="true">${i}</i><span>${n}</span></button>`).join('');
const h0 = location.hash.slice(1); if (VIEWS.some((v) => v[0] === h0)) S.view = h0;
ctl(); paint();
loadAll().then(() => { ctl(); build(false); S.fresh = true; paint(); });
