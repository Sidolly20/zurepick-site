// ai-picker.js: the AI Picker app screen. The picking rules live in ai-engine.js.
import * as E from './ai-engine.js';

const TZ = 'Africa/Lagos', API = window.ZUREPICKS_API_BASE || '', URL_ = 'https://zurepick.com/ai-betting-assistant.html';
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dk = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(t);
const lab = (date) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' }).format(Date.parse(date + 'T12:00:00Z'));
const whereOf = (m) => { const lg = String(m.lg || '').trim(), cn = String(m.cn || '').trim(); return !cn || lg.toLowerCase().includes(cn.toLowerCase()) ? lg : `${lg} · ${cn}`; };
const kickOf = (iso) => `${new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(iso))} · ${hm(iso)}`;
const hm = (i) => new Date(i).toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
const DATE = { today: dk(Date.now()), tomorrow: dk(Date.now() + 864e5) };
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
};

const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const state = { target: 2, day: 'today', markets: [], locked: [], banned: [], slip: null, seed: 0, busy: false, saved: store.get('zp_slips', []), stake: store.get('zp_stake', 1000), open: null };
if (!Array.isArray(state.saved)) state.saved = [];

/* ---------- match data ---------- */
const cache = {};
// every match we hold for a date: the saved file, replaced by the live API when it answers
async function loadDate(date) {
  if (cache[date]) return cache[date];
  return (cache[date] = (async () => {
    let ms = [];
    try { const r = await fetch('data/' + date + '.json', { cache: 'no-store' }); if (r.ok) ms = (await r.json()).matches || []; } catch { /* offline */ }
    if (API) {
      try {
        const c = new AbortController(), t = setTimeout(() => c.abort(), ms.length ? 3500 : 9000);
        const r = await fetch(API + '/api/matches?date=' + date, { signal: c.signal, cache: 'no-store' });
        clearTimeout(t);
        if (r.ok) {
          const j = await r.json();
          if (Array.isArray(j.matches) && j.matches.length) {
            // keep any final score the saved file already has, so saved slips can be marked
            const done = new Map(ms.filter((m) => ['FT', 'AET', 'PEN'].includes(m.st)).map((m) => [String(m.id), m]));
            ms = j.matches.map((m) => { const f = done.get(String(m.id)); done.delete(String(m.id)); return f && !['FT', 'AET', 'PEN'].includes(m.st) ? f : m; }).concat([...done.values()]);
          }
        }
      } catch { /* the saved file is used */ }
    }
    if (!ms.length) delete cache[date];
    return ms;
  })());
}
const open = (ms, date) => ms.filter((m) => m.d && dk(Date.parse(m.d)) === date && (!m.st || m.st === 'NS' || m.st === 'TBD') && Date.parse(m.d) > Date.now());
const dayGames = async () => open(await loadDate(DATE[state.day]), DATE[state.day]);
const priced = (ms) => ms.filter((m) => E.legs([m], 0).length);

let previews = null;
async function loadPreviews() {
  try { const r = await fetch('data/previews.json'); previews = r.ok ? await r.json() : {}; } catch { previews = {}; }
}
const preview = (m) => { const f = previews && previews[m.id]; return typeof f === 'string' && /^[a-z0-9-]+\.html$/.test(f) ? f : ''; };

/* ---------- small helpers ---------- */
let toastTimer;
let undo = null;
function toast(msg, back) {
  const t = $('zxToast');
  undo = back || null;
  $('zxToastText').textContent = msg; $('zxUndo').hidden = !back;
  t.classList.add('on'); clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.classList.remove('on'); undo = null; $('zxUndo').hidden = true; }, back ? 5000 : 2200);
}
const note = (msg) => { $('zxNote').textContent = msg || ''; };
const money = (n) => Math.round(n).toLocaleString('en-GB');
const inN = (p) => Math.max(1, Math.round(1 / p));
const dayWord = (date) => (date === DATE.today ? 'Today' : date === DATE.tomorrow ? 'Tomorrow' : lab(date));
const pressed = (el, on) => el && el.setAttribute('aria-pressed', on ? 'true' : 'false');

/* ---------- controls ---------- */
function syncControls() {
  pressed($('zxToday'), state.day === 'today'); pressed($('zxTomorrow'), state.day === 'tomorrow');
  document.querySelectorAll('#zxMarkets button').forEach((b) => pressed(b, b.dataset.m ? state.markets.includes(b.dataset.m) : !state.markets.length));
  const n = state.locked.length;
  $('zxPicks').textContent = n || '';
  document.querySelectorAll('.zx-lockbox').forEach((box) => {
    box.hidden = !n;
    box.innerHTML = n ? `<p class="zx-h">Your picks (${n}) · ${E.product(state.locked).toFixed(2)} odds</p>
      <ul>${state.locked.map((g) => `<li><span><b>${esc(g.m.h)} v ${esc(g.m.a)}</b>${esc(g.lb)} @ ${g.od.toFixed(2)}</span><button type="button" data-unlock="${esc(E.gid(g))}" aria-label="Remove ${esc(g.m.h)} pick">×</button></li>`).join('')}</ul>
      <div class="zx-row">${box.dataset.at === 'games' ? '<button type="button" class="zx-btn zx-solid" data-go="odds">Build around these</button>' : ''}<button type="button" class="zx-btn" data-act="mine">Check just my picks</button><button type="button" class="zx-btn" data-act="clear">Clear</button></div>` : '';
  });
}

function setDay(d) {
  if (state.day === d) return;
  state.day = d; state.locked = []; state.banned = []; state.slip = null; state.open = null;
  $('zxFind').value = ''; $('zxFound').innerHTML = '';
  note(''); syncControls(); renderSlip();
  if (view === 'games') find();
  if (view === 'slip') go('odds');
}

/* ---------- build around a game ---------- */
async function find() {
  const q = $('zxFind').value.trim().toLowerCase(), box = $('zxFound'), day = state.day;
  if (!box.innerHTML) box.innerHTML = '<p class="zx-tip">Loading games…</p>';
  const all = priced(await dayGames()).filter((m) => (m.h + ' ' + m.a + ' ' + m.lg).toLowerCase().includes(q)).sort((a, b) => Date.parse(a.d) - Date.parse(b.d));
  if ($('zxFind').value.trim().toLowerCase() !== q || day !== state.day) return;
  const ms = all.slice(0, 25);
  if (!ms.length) { box.innerHTML = `<p class="zx-tip">${q ? `No open game with prices matches that for ${day}.` : `No open games with prices for ${day} yet.`}</p>`; return; }
  if (q && ms.length === 1) state.open = String(ms[0].id);
  box.innerHTML = ms.map((m) => {
    const isOpen = state.open === String(m.id), page = preview(m);
    const picks = isOpen ? E.legs([m], 0).sort((a, b) => b.c - a.c) : [];
    return `<div class="zx-game"><button type="button" class="zx-gh" data-open="${esc(m.id)}" aria-expanded="${isOpen}"><b>${esc(m.h)} v ${esc(m.a)}</b><span>${esc(m.lg)} · ${hm(m.d)}</span></button>${isOpen ? `<div class="zx-picks">${picks.map((g) => `<button type="button" data-pick="${esc(m.id)}|${g.k}|${g.i}"><span>${esc(g.lb)}<small>${Math.round(g.c)}% chance</small></span><b>${g.od.toFixed(2)}</b></button>`).join('')}${page ? `<a href="${page}">Read the match preview →</a>` : ''}</div>` : ''}</div>`;
  }).join('') + (all.length > ms.length ? `<p class="zx-tip">Showing ${ms.length} of ${all.length}. Search to find the rest.</p>` : '');
}

async function lockFromList(spec) {
  const [id, k, i] = spec.split('|');
  const g = E.legs((await dayGames()).filter((m) => String(m.id) === id), 0).find((x) => x.k === k && x.i === +i);
  if (!g) return toast('That game has just closed.');
  if (state.locked.length >= 12) return toast('12 picks is the most you can lock.');
  state.locked = [...state.locked.filter((x) => E.gid(x) !== E.gid(g)), g];
  state.banned = state.banned.filter((x) => x !== E.gid(g));
  state.open = null;
  syncControls(); find(); toast('Added to your picks'); bump('zxPicks');
}

/* ---------- building ---------- */
function loading(msg) {
  $('zxOut').innerHTML = `<div class="zx-load" role="status"><div class="zx-scan" aria-hidden="true"><i></i><i></i><i></i><i></i><b></b></div><p id="zxLoadText">${esc(msg)}</p></div>`;
}

async function run(target, { shuffle = false, banned = [], locked = state.locked } = {}) {
  if (state.busy) return false;
  state.busy = true; note('');
  const before = state.slip, fresh = view !== 'slip';
  state.target = target;
  if (fresh) go('slip');
  loading('Reading the odds…');
  const games = dayGames();
  games.then((ms) => { const el = $('zxLoadText'); if (el) el.textContent = `Checking ${priced(ms).length} games…`; });
  const [ms] = await Promise.all([games, new Promise((r) => setTimeout(r, calm ? 0 : shuffle ? 400 : 750))]);
  state.busy = false;
  const d = state.day;
  const fail = (msg) => { state.slip = shuffle ? before : null; renderSlip(); if (!shuffle && view === 'slip') history.back(); note(msg); return false; };
  if (!priced(ms).length) return fail(`No games with odds are open for ${d}. Prices usually appear a day or two before kick-off.`);
  if (target === 1) {
    const r = E.singlePick(ms, state.seed, state.markets);
    if (!r) return fail(`No game is priced close enough to 2.00 for ${d} with these settings. Try other markets or the other day.`);
    state.slip = { target: 1, date: DATE[d], legs: r.legs, info: `Best choices out of ${r.games} games priced near 2.00. Bet the two separately, not together.` };
  } else {
    const r = E.buildSlip(ms, { target, markets: state.markets, locked, banned: [...state.banned, ...banned], shuffle, avoid: before ? E.slipKey(before.legs) : '' });
    if (r.error === 'over') return fail(`Your own picks already come to ${E.product(locked).toFixed(2)}, above ${target} odds. Pick a bigger number or remove one.`);
    if (r.error) return fail(`No ${target} odds slip passes our standard for ${d} with these settings. Try a smaller number, more markets or the other day. Skipping beats forcing a risky pick.`);
    const info = r.floor === null ? 'These are your own picks.' : `${r.legs.length} games. ${locked.length ? 'Games we added are' : 'Every game is'} rated ${r.tier}% or more by the market.${r.tier < 75 ? ' That is below our usual 75%, so the risk is higher.' : ''}`;
    state.slip = { target, date: DATE[d], legs: r.legs, info };
  }
  const old = new Set(shuffle && before ? before.legs.map((g) => E.gid(g) + g.k + g.i) : []);
  renderSlip(old.size ? { old } : { print: true });
  return true;
}

function showMine() {
  if (!state.locked.length) return;
  state.slip = { target: 0, date: DATE[state.day], legs: state.locked.slice(), info: 'These are your own picks.' };
  go('slip'); renderSlip({ print: true });
}

/* ---------- the slip on screen ---------- */
const title = (s) => (s.target === 1 ? 'Single shot' : s.target ? s.target + ' odds slip' : 'My picks');
const totalOf = (s) => (s.target === 1 ? s.legs[0].od : E.product(s.legs));
const chanceOf = (s) => (s.target === 1 ? s.legs[0].c / 100 : E.chance(s.legs));
const pct = (p) => (p * 100 < 1 ? 'under 1%' : Math.round(p * 100) + '%');
const text = (s) => [`ZurePick ${title(s)} · ${dayWord(s.date)} ${lab(s.date)}`, ...s.legs.map((g, i) => `${s.target === 1 ? (i ? 'Backup: ' : 'Shot: ') : ''}${g.m.h} v ${g.m.a}: ${g.lb} @${g.od.toFixed(2)} (${whereOf(g.m)}, ${kickOf(g.m.d)} Lagos)`), s.target === 1 ? '' : `Total odds ${totalOf(s).toFixed(2)}`, '18+. Not a guarantee.'].filter(Boolean).join('\n');
const shareUrl = (s) => URL_ + '#s=' + btoa(JSON.stringify([s.target, s.date, s.legs.map((g) => [E.gid(g), g.k, g.i, g.od, Math.round(g.c)])])).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const canEdit = (s) => s.target !== 1 && !s.shared && (s.date === DATE[state.day]);

const MIXC = { win: '#3ddc97', dc: '#5ab8ff', goals: '#ffb84d', btts: '#c58bff' };
function timelineHtml(list) {
  if (list.length < 2) return '';
  const mins = list.map((g) => { const p = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(g.m.d)); return +p[0].value * 60 + +p[2].value; });
  const lo = Math.max(0, Math.min(...mins) - 40), hi = Math.min(1440, Math.max(...mins) + 40), span = Math.max(60, hi - lo);
  const h = (m) => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  return `<div class="zx-tl" aria-label="Kick-off times"><div class="zx-tl-line">${list.map((g, i) => `<i style="left:${(((mins[i] - lo) / span) * 100).toFixed(1)}%;--i:${i}" title="${esc(g.m.h)} v ${esc(g.m.a)} ${hm(g.m.d)}"></i>`).join('')}</div><span>${h(lo)}</span><span>Kick-offs, Lagos time</span><span>${h(hi)}</span></div>`;
}
function dnaHtml(list) {
  if (list.length < 2) return '';
  const c = {}; list.forEach((g) => { const k = E.groupOf(g.k); c[k] = (c[k] || 0) + 1; });
  const names = Object.fromEntries(E.MARKETS), lgs = new Set(list.map((g) => g.m.lg)).size;
  return `<div class="zx-dna"><div class="zx-dna-bar" role="img" aria-label="Mix of markets">${Object.entries(c).map(([k, n], i) => `<i style="flex:${n};background:${MIXC[k]};--i:${i}"></i>`).join('')}</div><p>${Object.entries(c).map(([k, n]) => `<span><u style="background:${MIXC[k]}"></u>${names[k]} ${n}</span>`).join('')}<span>${lgs} league${lgs === 1 ? '' : 's'}</span></p></div>`;
}

/* ---------- stress test: how a slip can land, not just whether all legs win ---------- */
function landDist(ps) { // chance that exactly k of the legs land (legs treated as independent)
  let d = [1];
  for (const p of ps) { const n = new Array(d.length + 1).fill(0); d.forEach((v, k) => { n[k] += v * (1 - p); n[k + 1] += v * p; }); d = n; }
  return d;
}
function stressHtml(list, s, edit) {
  if (s.target === 1 || list.length < 2) return '';
  const ps = list.map((g) => Math.min(0.99, Math.max(0.01, g.c / 100))), N = ps.length, d = landDist(ps);
  const atLeast = (k) => d.slice(k).reduce((t, v) => t + v, 0);
  const rows = [[N, `All ${N} land`]];
  if (N >= 3) rows.push([N - 1, `At least ${N - 1} of ${N} land`]);
  if (N >= 5) rows.push([N - 2, `At least ${N - 2} of ${N} land`]);
  const wi = ps.reduce((m, p, i) => (p < ps[m] ? i : m), 0), w = list[wi];
  const odds = totalOf(s) / w.od, ch = chanceOf(s) / ps[wi];
  const unlocked = list.some((g) => !state.locked.some((x) => E.gid(x) === E.gid(g)));
  return `<section class="zx-str" aria-label="Slip stress test"><h3>Stress test</h3>
    <ul>${rows.map(([k, t]) => { const a = atLeast(k); return `<li><span>${t}</span><b>${pct(a)}</b><i style="--w:${Math.max(2, Math.round(a * 100))}%"></i></li>`; }).join('')}</ul>
    <p class="zx-weak"><b>Weakest leg:</b> ${esc(w.m.h)} v ${esc(w.m.a)} at ${Math.round(w.c)}%.<br>Without it this slip is ${odds.toFixed(2)} odds with a ${pct(Math.min(1, ch))} chance.</p>
    ${edit && unlocked ? '<button type="button" data-act="weakest">Swap the weakest leg</button>' : ''}</section>`;
}
async function swapWeakest() {
  const s = state.slip; if (!s || !s.legs.length) return;
  const free = s.legs.filter((g) => !state.locked.some((x) => E.gid(x) === E.gid(g)));
  if (!free.length) return toast('Every game is kept. Unkeep one to swap it.');
  const w = free.reduce((m, g) => (g.c < m.c ? g : m), free[0]);
  return swap(E.gid(w));
}
function renderSlip({ print = false, old = null } = {}) {
  const s = state.slip, out = $('zxOut');
  if (!s) { out.innerHTML = `<div class="zx-empty"><b>No slip yet</b><span>Choose your odds to build one.</span><button type="button" class="zx-btn zx-solid" data-go="odds">Choose odds</button></div>`; return; }
  const total = totalOf(s), ch = chanceOf(s), edit = canEdit(s), url = shareUrl(s), msg = text(s);
  const list = s.target === 1 ? s.legs : [...s.legs].sort((a, b) => Date.parse(a.m.d) - Date.parse(b.m.d));
  const rows = list.map((g, i) => {
    const c = Math.round(g.c), id = E.gid(g), isLocked = state.locked.some((x) => E.gid(x) === id), page = preview(g.m);
    const name = `${esc(g.m.h)} v ${esc(g.m.a)}`;
    const flip = old && !old.has(id + g.k + g.i);
    return `<li class="zx-leg${flip ? ' zx-flip' : ''}" style="--d:${Math.min(i * 70, 630)}ms"${edit ? ` data-swipe="${esc(id)}"` : ''}><div class="zx-lm">${s.target === 1 ? `<em>${i ? 'Backup' : 'Single shot'}</em>` : ''}<b>${page ? `<a href="${page}">${name}</a>` : name}</b><small class="zx-where"><span>${esc(whereOf(g.m))}</span><time datetime="${esc(g.m.d)}">${kickOf(g.m.d)}</time></small><span>${esc(g.lb)}</span></div><strong>${g.od.toFixed(2)}</strong><div class="zx-bar" aria-hidden="true"><i style="width:${c}%"></i></div><div class="zx-lf"><small>${c}% chance</small>${edit ? `<span><button type="button" data-lock="${esc(id)}" aria-pressed="${isLocked}">${isLocked ? 'Kept' : 'Keep'}</button><button type="button" data-swap="${esc(id)}">Swap</button><button type="button" data-drop="${esc(id)}">Remove</button></span>` : ''}</div></li>`;
  }).join('');
  out.innerHTML = `<article class="zx-ticket${print ? ' zx-print' : ''}" aria-label="${esc(title(s))}">
    <header><small>${dayWord(s.date)} · ${lab(s.date)}${s.shared ? ' · shared with you' : ''}</small><h2>${title(s)}</h2></header>
    <ol>${rows}</ol>
    ${timelineHtml(list)}${dnaHtml(list)}${stressHtml(list, s, edit)}
    <div class="zx-sum"><div><small>${s.target === 1 ? 'Shot odds' : 'Total odds'}</small><b>${total.toFixed(2)}</b></div><div class="zx-chance"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.9"/><circle class="zx-arc" cx="18" cy="18" r="15.9" style="stroke-dasharray:${(ch * 100).toFixed(1)} 100"/></svg><span><small>Chance</small><b>${pct(ch)}</b></span></div></div>
    ${edit ? '<p class="zx-hint">Swipe a game sideways to remove it.</p>' : ''}
    <p class="zx-info">${ch < 0.5 ? `About 1 in ${inN(ch)} like this wins. ` : ''}${esc(s.info || '')}</p>
    <div class="zx-stake"><label>Stake <input id="zxStake" type="number" min="0" step="100" inputmode="numeric" value="${esc(state.stake)}"></label><div><small>Possible return</small><b id="zxReturn">${money(state.stake * total)}</b></div></div>
    <div class="zx-acts">
      <button type="button" class="zx-main" data-act="save">Save and track</button>
      ${s.shared || !s.target ? '' : '<button type="button" data-act="shuffle">Shuffle</button>'}
      <button type="button" data-act="picture">Share picture</button>
      <button type="button" data-act="copy">Copy</button>
      <button type="button" data-act="link">Copy link</button>
      <a href="https://wa.me/?text=${encodeURIComponent(msg + '\n' + url)}" target="_blank" rel="noopener">WhatsApp</a>
      <a href="https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">Telegram</a>
    </div>
    <p class="zx-warn">Chances are worked out from bookmaker odds and are not guarantees. Nothing is placed or paid here. 18+ only. <a href="responsible-gambling.html">Bet responsibly</a>.</p>
  </article>`;
  if (print && !calm) countUp(out.querySelector('.zx-sum b'), total);
}
function countUp(el, to) {
  const t0 = performance.now();
  (function frame(t) {
    if (!el.isConnected) return;
    const k = Math.min(1, Math.max(0, (t - t0) / 600));
    el.textContent = (1 + (to - 1) * (1 - (1 - k) ** 3)).toFixed(2);
    if (k < 1) requestAnimationFrame(frame); else el.textContent = to.toFixed(2);
  })(t0);
}

async function swap(id) { // keeps every other game and finds a replacement for this one
  const s = state.slip, keep = s.legs.filter((g) => E.gid(g) !== id);
  state.locked = state.locked.filter((g) => E.gid(g) !== id);
  const target = s.target || Math.round(E.product(s.legs) * 100) / 100;
  if (await run(target, { shuffle: true, banned: [id], locked: keep })) { state.banned.push(id); toast('Game swapped'); }
  else { state.slip = s; renderSlip(); }
  syncControls();
}
function drop(id) {
  const s = state.slip, was = { slip: s, locked: [...state.locked], banned: [...state.banned] };
  state.locked = state.locked.filter((g) => E.gid(g) !== id); state.banned.push(id);
  const left = s.legs.filter((g) => E.gid(g) !== id);
  state.slip = left.length ? { ...s, target: 0, legs: left, info: 'You changed this slip.' } : null;
  renderSlip(); syncControls();
  toast('Game removed', () => { Object.assign(state, was); renderSlip(); syncControls(); });
}
function keep(id) {
  const g = state.slip.legs.find((x) => E.gid(x) === id);
  if (state.locked.some((x) => E.gid(x) === id)) state.locked = state.locked.filter((x) => E.gid(x) !== id);
  else if (g) state.locked.push(g);
  renderSlip(); syncControls();
}

async function copy(value, done) {
  try { await navigator.clipboard.writeText(value); toast(done); } catch { toast('Copying is blocked in this browser'); }
}

/* ---------- picture of the slip ---------- */
function drawSlip(s) {
  const W = 1080, rowH = 190, top = 400, H = top + s.legs.length * rowH + 330, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d'), font = (size, weight = 600) => `${weight} ${size}px "Plus Jakarta Sans", system-ui, sans-serif`;
  const fit = (str, max) => { if (x.measureText(str).width <= max) return str; while (str && x.measureText(str + '…').width > max) str = str.slice(0, -1); return str + '…'; };
  const write = (str, px, py, size, color, weight, max = W - 140, align = 'left') => { x.font = font(size, weight); x.fillStyle = color; x.textAlign = align; x.fillText(fit(str, max), px, py); };
  const rr = (px, py, w, h, r) => { x.beginPath(); x.roundRect(px, py, w, h, r); };
  const list = s.target === 1 ? s.legs : [...s.legs].sort((a, b) => Date.parse(a.m.d) - Date.parse(b.m.d));
  const bg = x.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#06140e'); bg.addColorStop(.55, '#0a1f17'); bg.addColorStop(1, '#0b1020');
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  for (const [cx, cy, col] of [[W, 80, 'rgba(61,220,151,.30)'], [0, H * .55, 'rgba(90,184,255,.18)']]) { const g = x.createRadialGradient(cx, cy, 0, cx, cy, 620); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  rr(60, 60, 84, 84, 26); const lg = x.createLinearGradient(60, 60, 144, 144); lg.addColorStop(0, '#3ddc97'); lg.addColorStop(1, '#5ab8ff'); x.fillStyle = lg; x.fill();
  write('Z', 102, 118, 56, '#04110b', 800, 80, 'center');
  write('ZurePick', 170, 118, 46, '#ffffff', 800);
  write(lab(s.date) + ' · Lagos time', W - 70, 112, 28, '#9fb3a8', 600, 420, 'right');
  write(title(s), 70, 250, 78, '#ffffff', 800);
  write(`${s.legs.length} game${s.legs.length === 1 ? '' : 's'} · odds ${totalOf(s).toFixed(2)} · chance ${pct(chanceOf(s))}`, 70, 318, 34, '#3ddc97', 700);
  let y = top;
  list.forEach((g) => {
    rr(50, y, W - 100, rowH - 22, 30); x.fillStyle = 'rgba(255,255,255,.06)'; x.fill(); x.strokeStyle = 'rgba(255,255,255,.10)'; x.lineWidth = 2; x.stroke();
    rr(50, y + 26, 10, rowH - 74, 5); x.fillStyle = MIXC[E.groupOf(g.k)]; x.fill();
    write(`${g.m.h} v ${g.m.a}`, 92, y + 56, 38, '#ffffff', 800, 650);
    write(g.lb, 92, y + 102, 31, '#3ddc97', 700, 650);
    write(`${whereOf(g.m)}  ·  ${kickOf(g.m.d)}`.toUpperCase(), 92, y + 146, 23, '#9fb3a8', 700, 700);
    write(g.od.toFixed(2), W - 90, y + 92, 58, '#ffffff', 800, 220, 'right');
    y += rowH;
  });
  y += 18;
  x.setLineDash([10, 12]); x.strokeStyle = 'rgba(255,255,255,.22)'; x.lineWidth = 3; x.beginPath(); x.moveTo(60, y); x.lineTo(W - 60, y); x.stroke(); x.setLineDash([]);
  write(s.target === 1 ? 'SHOT ODDS' : 'TOTAL ODDS', 70, y + 66, 28, '#9fb3a8', 700);
  write(totalOf(s).toFixed(2), 70, y + 160, 96, '#ffffff', 800, 440);
  write('CHANCE', W - 70, y + 66, 28, '#9fb3a8', 700, 300, 'right');
  write(pct(chanceOf(s)), W - 70, y + 160, 96, '#3ddc97', 800, 440, 'right');
  write('zurepick.com · 18+ · Chances are estimates, not guarantees. Bet responsibly.', W / 2, H - 50, 26, '#9fb3a8', 600, W - 80, 'center');
  return c;
}
async function picture() {
  try { await document.fonts?.ready; } catch { /* system font */ }
  drawSlip(state.slip).toBlob(async (blob) => {
    if (!blob) return toast('Could not make the picture');
    const file = new File([blob], 'zurepick-slip.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = file.name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Picture saved to your downloads');
  }, 'image/png');
}

/* ---------- my slips ---------- */
function save() {
  const s = state.slip, key = s.date + s.target + E.slipKey(s.legs);
  if (state.saved.some((x) => x.key === key)) return toast('Already saved in My slips');
  state.saved.unshift({
    key, id: Date.now(), target: s.target, date: s.date, stake: state.stake,
    legs: s.legs.map((g) => ({ id: E.gid(g), h: g.m.h, a: g.m.a, d: g.m.d, lg: g.m.lg || '', cn: g.m.cn || '', k: g.k, i: g.i, od: g.od, lb: g.lb, c: Math.round(g.c) })),
  });
  state.saved = state.saved.slice(0, 30);
  const kept = store.set('zp_slips', state.saved);
  fly(); countSaved(); toast(kept ? 'Saved. See My slips.' : 'This browser would not save it');
}
const countSaved = () => { $('zxCount').textContent = state.saved.length ? state.saved.length : ''; };

/* ---------- animations ---------- */
function bump(id) { const el = $(id); el.classList.remove('zx-bump'); void el.offsetWidth; el.classList.add('zx-bump'); }
function fly() { // the saved ticket shrinks into the "My slips" tab
  const from = document.querySelector('#zxOut .zx-ticket>header'), to = document.querySelector('[data-tab="mine"]');
  if (calm || !from || !from.animate) return;
  const r = from.getBoundingClientRect(), t = to.getBoundingClientRect();
  const ghost = document.createElement('div');
  ghost.className = 'zx-ghost';
  const top = Math.max(r.top, $('zxBody').getBoundingClientRect().top);
  Object.assign(ghost.style, { left: r.left + 'px', top: top + 'px', width: r.width + 'px', height: r.height + 'px' });
  $('zxApp').append(ghost);
  ghost.animate([{ transform: 'none', opacity: 0.95 }, { transform: `translate(${t.left + t.width / 2 - r.left - r.width / 2}px,${t.top + t.height / 2 - top - r.height / 2}px) scale(.06)`, opacity: 0.4 }], { duration: 450, easing: 'cubic-bezier(.5,0,.8,.6)' }).onfinish = () => { ghost.remove(); bump('zxCount'); };
}
function confetti() {
  if (calm || !document.body.animate) return;
  const box = $('zxFx'), colours = ['#3ddc97', '#ffffff', '#ff8a3d', '#ffd34e'];
  for (let i = 0; i < 44; i++) {
    const p = document.createElement('i');
    p.style.background = colours[i % colours.length]; p.style.left = Math.random() * 100 + '%';
    box.append(p);
    p.animate([{ transform: 'translateY(-20px) rotate(0deg)', opacity: 1 }, { transform: `translate(${Math.random() * 120 - 60}px,${box.clientHeight * (0.45 + Math.random() * 0.45)}px) rotate(${Math.random() * 720}deg)`, opacity: 0 }], { duration: 900 + Math.random() * 600, delay: Math.random() * 200, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'backwards' }).onfinish = () => p.remove();
  }
}
const WORD = { won: 'Won', lost: 'Lost', void: 'Void', live: 'Live', wait: 'Pending', check: 'Check score' };

setInterval(() => { if (!document.hidden && !app.hidden && view === 'mine') renderSaved(); }, 60000);
async function renderSaved() {
  const box = $('zxMine');
  if (!state.saved.length) { box.innerHTML = `<div class="zx-empty"><b>No saved slips yet</b><span>Build a slip and tap “Save and track”. Scores and won or lost show here.</span></div>`; return; }
  if (!box.innerHTML) box.innerHTML = '<p class="zx-tip">Checking scores…</p>';
  const days = {};
  await Promise.all([...new Set(state.saved.map((s) => s.date))].map(async (d) => { delete cache[d]; days[d] = await loadDate(d); }));
  let won = 0, lost = 0;
  const cards = state.saved.map((s) => {
    const rows = s.legs.map((l) => {
      const m = (days[s.date] || []).find((x) => String(x.id) === l.id) || (days[s.date] || []).find((x) => x.h === l.h && x.a === l.a);
      const g = E.grade(l, m || (Date.parse(l.d) > Date.now() ? { st: 'NS', d: l.d } : null));
      const score = m && m.sc && m.sc[0] != null ? `${m.sc[0]}–${m.sc[1]}` : hm(l.d);
      return { l, g, score };
    });
    // The single shot is two separate bets: it is judged on the first one.
    const status = s.target === 1 ? rows[0].g : E.slipStatus(rows.map((r) => r.g));
    if (status === 'won' && !s.cheered) s.just = true;
    if (status === 'won') won++; if (status === 'lost') lost++;
    const odds = s.target === 1 ? s.legs[0].od : rows.reduce((t, r) => t * (r.g === 'void' ? 1 : r.l.od), 1);
    const GL = { won: 'won', lost: 'lost', live: 'live', void: 'void' }, done = rows.filter((r) => r.g === 'won' || r.g === 'void').length;
    const left = rows.filter((r) => r.g === 'wait' || r.g === 'live' || r.g === 'check'), N = rows.length;
    const alive = status === 'lost' ? 'Out. One leg lost.' : status === 'won' ? 'Every game landed.' : left.length ? `${done} of ${N} landed, ${left.length} to play${left.every((r) => r.l.c) && s.target !== 1 ? `, ${pct(left.reduce((t, r) => t * r.l.c / 100, 1))} still to land` : ''}` : '';
    const strip = `<div class="zx-live" role="img" aria-label="${done} of ${N} games landed">${rows.map((r) => `<i class="${GL[r.g] || ''}"></i>`).join('')}</div><p class="zx-alive">${alive}</p>`;
    const mark = { won: '✅', lost: '❌', live: '🔴', void: '➖' };
    const shareMsg = `ZurePick ${title(s)} · ${lab(s.date)}: ${WORD[status]}\n` + rows.map((r) => `${mark[r.g] || '⏳'} ${r.l.h} v ${r.l.a}: ${r.l.lb} @${r.l.od.toFixed(2)}${r.score && /–/.test(r.score) ? ' (' + r.score + ')' : ''}`).join('\n') + '\n' + URL_;
    return `<article class="zx-saved"><header><div><b>${title(s)}</b><small>${lab(s.date)} · ${odds.toFixed(2)} odds${s.stake > 0 ? ` · stake ${money(s.stake)}${status === 'won' ? `, return ${money(s.stake * odds)}` : ''}` : ''}</small></div><span class="zx-st ${status}">${WORD[status]}</span></header>
      ${s.target === 1 ? '' : strip}<ul>${rows.map((r) => `<li><span><b>${esc(r.l.h)} v ${esc(r.l.a)}</b>${esc(r.l.lb)} @ ${r.l.od.toFixed(2)}${r.l.lg ? `<small class="zx-where"><span>${esc(whereOf(r.l))}</span><time>${kickOf(r.l.d)}</time></small>` : ''}</span><em>${esc(r.score)}</em><i class="zx-st ${r.g}">${WORD[r.g]}</i></li>`).join('')}</ul>
      <div class="zx-sacts"><a href="https://wa.me/?text=${encodeURIComponent(shareMsg)}" target="_blank" rel="noopener">Share status</a><button type="button" data-del="${s.id}">Remove</button></div></article>`;
  });
  // celebrate a win once, the first time it is seen
  const fresh = state.saved.filter((s) => s.just);
  if (fresh.length && view === 'mine') { fresh.forEach((s) => { delete s.just; s.cheered = true; }); store.set('zp_slips', state.saved); confetti(); }
  box.innerHTML = `<p class="zx-tally"><b>${won}</b> won · <b>${lost}</b> lost · saved on this device only</p>${cards.join('')}`;
}

/* ---------- app screens ---------- */
const app = $('zxApp');
document.body.append(app);
const TITLES = { odds: 'AI Picker', markets: 'Markets', slip: 'Your slip', games: 'Games', mine: 'My slips' };
const ORDER = ['odds', 'markets', 'slip', 'games', 'mine'];
let view = 'odds', timer, opener = null;
const depth = () => history.state?.n || 0;

function display(v) {
  if (!TITLES[v] || (v === 'slip' && !state.slip && !state.busy)) v = 'odds';
  const wasShut = app.hidden, dir = ORDER.indexOf(v) < ORDER.indexOf(view) ? 'zx-left' : 'zx-right';
  const changed = v !== view || wasShut;
  view = v;
  if (wasShut) {
    app.hidden = false;
    document.documentElement.classList.add('zx-lock');
    [...document.body.children].forEach((el) => { if (el !== app && !el.inert) { el.inert = true; el.dataset.zxInert = '1'; } });
    app.classList.remove('zx-opening'); void app.offsetWidth; app.classList.add('zx-opening');
    $('zxClose').focus({ preventScroll: true });
  }
  if (!changed) return;
  app.querySelectorAll('.zx-view').forEach((el) => { el.hidden = el.dataset.view !== v; el.classList.remove('zx-left', 'zx-right'); if (el.dataset.view === v && !wasShut) el.classList.add(dir); });
  $('zxTitle').textContent = TITLES[v];
  { const t = v === 'markets' || v === 'slip' ? 'odds' : v; app.querySelector('.zx-tabs').style.setProperty('--ti', ['odds', 'games', 'mine'].indexOf(t)); }
  $('zxBack').hidden = depth() < 2;
  $('zxDays').hidden = v === 'slip' || v === 'mine';
  app.querySelectorAll('[data-tab]').forEach((b) => pressed(b, b.dataset.tab === (v === 'markets' || v === 'slip' ? 'odds' : v)));
  $('zxBody').scrollTop = 0;
  if (v === 'markets') $('zxPlan').textContent = state.target === 1 ? 'Single shot' : state.target + ' odds';
  if (v === 'games') find();
  clearInterval(timer);
  if (v === 'mine') { renderSaved(); timer = setInterval(() => document.hidden || renderSaved(), 120000); }
}
// every screen is a step in the browser's history, so the phone's back button goes back one screen
function go(v) {
  if (app.hidden) return openApp(v);
  if (v === view) return;
  history.pushState({ zx: v, n: depth() + 1 }, '');
  display(v);
}
function openApp(v = 'odds', from) {
  if (!app.hidden) return go(v);
  const r = from?.getBoundingClientRect();
  app.style.setProperty('--ox', r ? r.left + r.width / 2 + 'px' : '50%');
  app.style.setProperty('--oy', r ? r.top + r.height / 2 + 'px' : '50%');
  opener = from || null;
  history.pushState({ zx: v, n: 1 }, '', location.pathname + location.search);
  display(v);
}
function hide() {
  if (app.hidden) return;
  app.hidden = true; clearInterval(timer);
  document.documentElement.classList.remove('zx-lock');
  document.querySelectorAll('[data-zx-inert]').forEach((el) => { el.inert = false; delete el.dataset.zxInert; });
  opener?.focus({ preventScroll: true });
}
const closeApp = () => (depth() ? history.go(-depth()) : hide());
addEventListener('popstate', (e) => (e.state?.zx ? display(e.state.zx) : hide()));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !app.hidden) history.back(); });

/* ---------- shared links ---------- */
async function openShared() {
  const raw = location.hash.match(/^#s=([A-Za-z0-9_-]{10,4000})$/)?.[1];
  if (!raw) return;
  try {
    const [target, date, list] = JSON.parse(atob(raw.replace(/-/g, '+').replace(/_/g, '/')));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Array.isArray(list) || !list.length || list.length > 15) return;
    history.replaceState(null, '', location.pathname + location.search);
    openApp('odds'); state.busy = true; go('slip'); loading('Opening the shared slip…');
    const ms = await loadDate(date);
    state.busy = false;
    const found = list.map(([id, k, i, od, c]) => {
      const m = ms.find((x) => String(x.id) === String(id)), lb = E.label(String(k), +i);
      return m && lb && od > 1 && od < 1000 && c >= 0 && c <= 100 ? { m, k: String(k), i: +i, od: +od, c: +c, lb } : null;
    });
    if (found.some((g) => !g)) { state.slip = null; renderSlip(); history.back(); return note('That shared slip is too old to open.'); }
    state.slip = { target: Number(target) > 0 ? Number(target) : 0, date, legs: found, shared: true, info: 'Odds are the ones shown when it was shared and may have moved.' };
    renderSlip({ print: true });
  } catch { state.busy = false; openApp('odds'); note('That shared link is not complete.'); }
}

/* ---------- events ---------- */
const validTarget = (n) => n === 1 || (n >= 1.5 && n <= 50);
function choose(n) { state.target = n; state.seed = 0; state.banned = []; go('markets'); }

app.addEventListener('click', (e) => {
  if (e.target === app) return closeApp();
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (b.id === 'zxUndo') { const back = undo; undo = null; $('zxToast').classList.remove('on'); return back?.(); }
  note('');
  if (b.id === 'zxClose') return closeApp();
  if (b.id === 'zxBack') return history.back();
  if (b.id === 'zxToday') return setDay('today');
  if (b.id === 'zxTomorrow') return setDay('tomorrow');
  if (b.id === 'zxGo') { state.seed = 0; return run(state.target); }
  if (d.tab) return go(d.tab);
  if (d.go) return go(d.go);
  if (d.n) return choose(+d.n);
  if (b.parentElement?.id === 'zxMarkets') { state.markets = !d.m ? [] : state.markets.includes(d.m) ? state.markets.filter((m) => m !== d.m) : [...state.markets, d.m]; return syncControls(); }
  if (d.open) { state.open = state.open === d.open ? null : d.open; return find(); }
  if (d.pick) return lockFromList(d.pick);
  if (d.unlock) { state.locked = state.locked.filter((g) => E.gid(g) !== d.unlock); syncControls(); return renderSlip(); }
  if (d.lock) return keep(d.lock);
  if (d.swap) return swap(d.swap);
  if (d.drop) return drop(d.drop);
  if (d.del) { state.saved = state.saved.filter((s) => String(s.id) !== d.del); store.set('zp_slips', state.saved); countSaved(); return renderSaved(); }
  if (d.act === 'mine') return showMine();
  if (d.act === 'clear') { state.locked = []; syncControls(); return renderSlip(); }
  if (d.act === 'save') return save();
  if (d.act === 'weakest') return swapWeakest();
  if (d.act === 'shuffle') { state.seed++; return run(state.slip.target, { shuffle: true }); }
  if (d.act === 'picture') return picture();
  if (d.act === 'copy') return copy(text(state.slip) + '\n' + shareUrl(state.slip), 'Slip copied');
  if (d.act === 'link') return copy(shareUrl(state.slip), 'Link copied');
});
app.addEventListener('input', (e) => {
  if (e.target.id === 'zxStake') {
    state.stake = Math.max(0, Math.min(1e9, +e.target.value || 0)); store.set('zp_stake', state.stake);
    $('zxReturn').textContent = money(state.stake * totalOf(state.slip));
  }
  if (e.target.id === 'zxFind') { state.open = null; find(); }
});

// soft ripple where a button is touched
document.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.zx button, .zx-launch button');
  if (!b || calm) return;
  const r = b.getBoundingClientRect(), dot = document.createElement('span'), size = Math.max(r.width, r.height) * 2;
  dot.className = 'zx-ripple';
  Object.assign(dot.style, { width: size + 'px', height: size + 'px', left: e.clientX - r.left - size / 2 + 'px', top: e.clientY - r.top - size / 2 + 'px' });
  b.append(dot); setTimeout(() => dot.remove(), 500);
});

// swipe a game sideways to remove it
let swipe = null, swiped = 0;
app.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('[data-swipe]');
  if (el && !e.target.closest('button') && e.isPrimary) swipe = { el, x: e.clientX, y: e.clientY, dx: 0, on: false };
});
// a drag that starts on a game's name must swipe the card, not drag the link
app.addEventListener('dragstart', (e) => { if (e.target.closest?.('[data-swipe]') || e.target.parentElement?.closest('[data-swipe]')) e.preventDefault(); });
app.addEventListener('pointermove', (e) => {
  if (!swipe) return;
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
  if (!swipe.on) {
    if (Math.abs(dy) > 12) { swipe = null; return; }
    if (Math.abs(dx) < 12) return;
    swipe.on = true; swipe.el.setPointerCapture?.(e.pointerId); swipe.el.classList.add('zx-dragging');
  }
  swipe.dx = dx;
  swipe.el.style.transform = `translateX(${dx}px)`; swipe.el.style.opacity = Math.max(0.25, 1 - Math.abs(dx) / 280);
});
function endSwipe(cancelled) {
  if (!swipe) return;
  const { el, dx, on } = swipe; swipe = null;
  if (!on) return;
  swiped = Date.now(); el.classList.remove('zx-dragging');
  if (!cancelled && Math.abs(dx) > 100) {
    el.style.transform = `translateX(${dx > 0 ? 110 : -110}%)`; el.style.opacity = 0;
    setTimeout(() => el.isConnected && drop(el.dataset.swipe), calm ? 0 : 200);
  } else { el.style.transform = ''; el.style.opacity = ''; }
}
app.addEventListener('pointerup', () => endSwipe(false));
app.addEventListener('pointercancel', () => endSwipe(true));
app.addEventListener('click', (e) => { if (Date.now() - swiped < 300) { e.preventDefault(); e.stopPropagation(); } }, true);

$('zxCustom').addEventListener('submit', (e) => {
  e.preventDefault();
  const n = Math.round(parseFloat($('zxNum').value) * 100) / 100;
  if (!(n >= 1.5 && n <= 50)) return note('Type a number from 1.5 to 50.');
  note(''); choose(n);
});
$('zxAsk').addEventListener('submit', async (e) => {
  e.preventDefault();
  const q = $('zxQ').value.trim(), a = E.parseAsk(q);
  if (a.day) setDay(a.day);
  if (a.markets.length) { state.markets = a.markets; syncControls(); }
  if (a.target !== null) {
    if (!validTarget(a.target)) return note('I can build from 1.5 to 50 odds, or a single shot.');
    state.seed = 0; state.banned = []; return run(a.target);
  }
  // otherwise treat the words as a team name
  const words = q.toLowerCase().replace(/\b(today|tonight|tomorrow|show|me|find|game|match|for|the)\b/g, ' ').replace(/\s+/g, ' ').trim();
  if (words.length >= 2 && priced(await dayGames()).some((m) => (m.h + ' ' + m.a).toLowerCase().includes(words))) {
    $('zxFind').value = words; state.open = null; note(''); return view === 'games' ? find() : go('games');
  }
  if (a.day || a.markets.length) return note('Settings changed. Now tap the odds you want.');
  note('Try “5 odds goals tomorrow”, “single shot”, or a team name.');
});
addEventListener('hashchange', openShared);

/* ---------- start ---------- */
$('zxTodayL').textContent = lab(DATE.today); $('zxTomorrowL').textContent = lab(DATE.tomorrow);
syncControls(); renderSlip(); countSaved();
loadPreviews();
$('zxLaunch').hidden = false;
$('zxOpen').addEventListener('click', (e) => openApp('odds', e.currentTarget));
$('zxOpenMine').addEventListener('click', (e) => openApp('mine', e.currentTarget));
// "Add to home screen", where the browser offers it
let install = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); install = e; $('zxInstall').hidden = false; });
$('zxInstall').addEventListener('click', async () => { if (!install) return; install.prompt(); await install.userChoice; install = null; $('zxInstall').hidden = true; });
for (const [d, id] of [['today', 'zxTodayL'], ['tomorrow', 'zxTomorrowL']]) {
  loadDate(DATE[d]).then((ms) => { const n = priced(open(ms, DATE[d])).length; $(id).textContent = lab(DATE[d]) + ' · ' + n + (n === 1 ? ' game' : ' games'); });
}
// Open the app at once for visitors who tapped "AI Picker" on the site or the home screen icon.
// Visitors arriving from a search engine see the page first, with the button.
function start() {
  if (history.state?.zx) return display(history.state.zx);
  if (location.hash.startsWith('#s=')) return openShared();
  const nav = performance.getEntriesByType('navigation')[0]?.type;
  let inside = false;
  try { const r = new URL(document.referrer); inside = r.origin === location.origin && r.pathname !== location.pathname; } catch { /* no referrer */ }
  if (location.hash === '#app' || (nav === 'navigate' && (inside || matchMedia('(display-mode: standalone)').matches))) {
    history.replaceState(null, '', location.pathname + location.search);
    openApp('odds');
  }
}
start();
