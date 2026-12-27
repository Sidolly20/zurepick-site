// The slip builder page. Picking rules come from ai-engine.js.
import * as E from './ai-engine.js';
const $ = (id) => document.getElementById(id), TZ = 'Africa/Lagos';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dk = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(t);
const when = (d) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(Date.parse(d));
const RISK = { safe: [75, 70], balanced: [70, 65, 60], bold: [60, 55, 50] };
let day = 'today', risk = 'balanced', target = 10, slip = [], banned = [], parts = 1;
const cache = {};
const load = (d) => (cache[d] ||= fetch(`data/${d}.json`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : {})).then((j) => j.matches || []).catch(() => { delete cache[d]; return []; }));
async function games() {
  const now = Date.now(), days = { today: [0], tomorrow: [1], mixed: [0, 1] }[day].map((o) => dk(now + o * 864e5));
  const all = (await Promise.all(days.map(load))).flat();
  return all.filter((m) => Date.parse(m.d) > now && days.includes(dk(Date.parse(m.d))) && (!m.st || m.st === 'NS' || m.st === 'TBD'));
}
function find(ms, T, locked = []) {
  const used = new Set([...locked.map(E.gid), ...banned]), have = E.product(locked);
  if (locked.length && have >= T * 0.97) return locked;
  for (const floor of RISK[risk]) {
    const pool = E.legs(ms, floor).filter((g) => !used.has(E.gid(g)));
    for (const p of [E.cap(pool), pool]) for (const [lo, hi] of [[0.97, 1.08], [0.9, 1.18]]) {
      const r = E.dpPick(p, (T * lo) / have, (T * hi) / have, Math.max(1, 25 - locked.length), 1, false);
      if (r) return [...locked, ...r.legs];
    }
  }
  return null;
}
const say = (t) => { $('sbMsg').textContent = t; };
async function build(locked = []) {
  say('Building…');
  const ms = await games(), r = find(ms, target, locked);
  if (r) { slip = r; say(''); return draw(); }
  if (locked.length) return say('No replacement fits. Try another risk level.');
  slip = []; draw();
  const best = [100, 50, 20, 10, 5, 3, 2].find((t) => t < target && find(ms, t));
  say(ms.length ? `${target} odds can’t be built from these games.${best ? ` ${best} odds is possible.` : ''} Try Mixed or a bolder risk.` : 'No games with odds left here. Try Tomorrow or Mixed.');
}
const pct = (c) => (c * 100 >= 10 ? Math.round(c * 100) : (c * 100).toFixed(c < 0.001 ? 2 : 1)) + '%';
function draw() {
  slip.sort((a, b) => a.m.d.localeCompare(b.m.d));
  $('sbOut').hidden = !slip.length;
  if (!slip.length) return;
  const c = E.chance(slip);
  $('sbOdds').textContent = E.product(slip).toFixed(2);
  $('sbChance').textContent = pct(c);
  $('sbNote').textContent = `${slip.length} game${slip.length > 1 ? 's' : ''}. About 1 slip in ${Math.max(1, Math.round(1 / c))} like this wins.`;
  const groups = Array.from({ length: Math.min(parts, slip.length) }, () => []);
  slip.forEach((g, i) => groups[i % groups.length].push(g));
  $('sbList').innerHTML = groups.map((L, n) => (groups.length > 1 ? `<h3>Slip ${n + 1}: ${E.product(L).toFixed(2)} odds, ${pct(E.chance(L))} chance</h3>` : '') + L.map((g) => {
    const id = esc(E.gid(g));
    return `<div class="sb-leg"><div><b>${esc(g.m.h)} v ${esc(g.m.a)}</b><span>${esc(g.lb)}</span><small>${when(g.m.d)} · ${Math.round(g.c)}% · ${esc(g.m.lg)}</small></div><strong>${g.od.toFixed(2)}</strong><p><button type="button" data-swap="${id}">Swap</button><button type="button" data-drop="${id}">Remove</button></p></div>`;
  }).join('')).join('');
}
const swap = (id) => { banned.push(id); build(slip.filter((g) => E.gid(g) !== id)); };
const text = () => slip.map((g) => `${g.m.h} v ${g.m.a}: ${g.lb} @ ${g.od.toFixed(2)}`).join('\n') + `\nTotal ${E.product(slip).toFixed(2)}, chance ${pct(E.chance(slip))}\nzurepick.com · 18+`;
const read = () => { try { return JSON.parse(localStorage.zpSlips2) || []; } catch { return []; } };
const write = (v) => { try { localStorage.zpSlips2 = JSON.stringify(v); return true; } catch { return false; } };
async function saved() {
  const list = read();
  $('sbSavedBox').hidden = !list.length;
  const rows = await Promise.all(list.map(async (s, i) => {
    const grades = await Promise.all(s.legs.map(async (l) => E.grade(l, (await load(dk(Date.parse(l.d)))).find((m) => String(m.id) === l.id))));
    const st = { won: 'Won', lost: 'Lost', live: 'Live', wait: 'Waiting', check: 'Check result', void: 'Void' }[E.slipStatus(grades)];
    return `<li><span>${s.odds} odds, ${s.legs.length} game${s.legs.length > 1 ? 's' : ''}</span><b>${st}</b><button type="button" data-del="${i}">Delete</button></li>`;
  }));
  $('sbSaved').innerHTML = rows.join('');
}
$('sb').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  const press = () => b.parentNode.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
  if (d.day) { day = d.day; banned = []; press(); if (slip.length) build(); }
  else if (d.risk) { risk = d.risk; press(); if (slip.length) build(); }
  else if (d.odds) { target = +d.odds; $('sbRange').value = target; $('sbT').textContent = target; }
  else if (b.id === 'sbGo') { banned = []; parts = 1; build(); }
  else if (d.swap) swap(d.swap);
  else if (d.drop) { slip = slip.filter((g) => E.gid(g) !== d.drop); draw(); }
  else if (b.id === 'sbWeak') swap(E.gid(slip.reduce((a, g) => (g.c < a.c ? g : a))));
  else if (b.id === 'sbSplit') { parts = parts % 3 + 1; draw(); }
  else if (b.id === 'sbShare') { const t = text(); if (navigator.share) navigator.share({ text: t }).catch(() => {}); else navigator.clipboard.writeText(t).then(() => say('Slip copied.'), () => say('Could not copy the slip.')); }
  else if (b.id === 'sbSave') { const ok = write([{ odds: E.product(slip).toFixed(2), legs: slip.map((g) => ({ id: String(g.m.id), d: g.m.d, k: g.k, i: g.i })) }, ...read()].slice(0, 50)); say(ok ? 'Saved below.' : 'This browser would not save it.'); saved(); }
  else if (d.del) { const l = read(); l.splice(+d.del, 1); write(l); saved(); }
});
$('sbRange').addEventListener('input', (e) => { target = +e.target.value; $('sbT').textContent = target; });

// ---- link and picture sharing, and slips saved in the old picker ----
const link = () => 'https://zurepick.com/ai-betting-assistant.html#s=' + btoa(JSON.stringify([+E.product(slip).toFixed(2), '', slip.map((g) => [String(g.m.id), g.k, g.i, g.od, Math.round(g.c), dk(Date.parse(g.m.d))])])).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
$('sbLink').onclick = () => navigator.clipboard.writeText(link()).then(() => say('Link copied.'), () => say('Could not copy. Use Share instead.'));
$('sbPic').onclick = () => {
  const cv = document.createElement('canvas'), x = cv.getContext('2d');
  cv.width = 1080; cv.height = 330 + slip.length * 130;
  const write = (t, px, py, size, color = '#161616', right = false, max = 800) => { x.font = `700 ${size}px "Source Sans 3",sans-serif`; x.fillStyle = color; x.textAlign = right ? 'right' : 'left'; x.fillText(t, px, py, max); };
  x.fillStyle = '#fff'; x.fillRect(0, 0, 1080, cv.height);
  write('ZurePick', 60, 100, 60); x.fillStyle = '#161616'; x.fillRect(60, 130, 960, 5);
  write(`${E.product(slip).toFixed(2)} odds`, 60, 215, 64, '#14532d'); write(`${pct(E.chance(slip))} chance all win`, 1020, 215, 36, '#676767', true);
  slip.forEach((g, n) => { const y = 260 + n * 130; x.fillStyle = '#ddd'; x.fillRect(60, y, 960, 2); write(`${g.m.h} v ${g.m.a}`, 60, y + 52, 38); write(`${g.lb} · ${when(g.m.d)}`, 60, y + 100, 30, '#14532d'); write(g.od.toFixed(2), 1020, y + 52, 38, '#161616', true); });
  write('zurepick.com · 18+ · Chances are estimates, not promises.', 60, cv.height - 30, 26, '#676767', false, 960);
  cv.toBlob((b) => {
    if (!b) return say('Could not make the picture.');
    const file = new File([b], 'zurepick-slip.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {});
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
};
async function openShared() {
  const raw = location.hash.match(/^#s=([A-Za-z0-9_-]{10,6000})$/)?.[1];
  if (!raw) return;
  try {
    const [, date, list] = JSON.parse(atob(raw.replace(/-/g, '+').replace(/_/g, '/')));
    if (!Array.isArray(list) || !list.length || list.length > 25) throw 0;
    const found = await Promise.all(list.map(async ([id, k, i, od, c, d = date]) => {
      if (!/^\d{4}-\d\d-\d\d$/.test(d)) return null;
      const m = (await load(d)).find((v) => String(v.id) === String(id)), lb = E.label(String(k), +i);
      return m && lb && od > 1 && od < 1000 && c >= 0 && c <= 100 ? { m, k: String(k), i: +i, od: +od, c: +c, lb } : null;
    }));
    if (found.some((g) => !g)) return say('That shared slip is too old to open.');
    slip = found; parts = 1; draw(); say('Shared slip. Odds are as they were when shared.'); $('sbOut').scrollIntoView();
  } catch { say('That shared link is not complete.'); }
}
function moveOld() {
  try {
    if (localStorage.zpSlipsMoved) return;
    const old = JSON.parse(localStorage.zp_slips || '[]').filter((s) => s?.legs?.length).map((s) => {
      const legs = s.target === 1 ? s.legs.slice(0, 1) : s.legs; // a single shot is judged on its first pick
      return { odds: legs.reduce((t, l) => t * l.od, 1).toFixed(2), legs: legs.map((l) => ({ id: String(l.id), d: l.d, k: l.k, i: l.i })) };
    });
    if (write([...read(), ...old])) localStorage.zpSlipsMoved = '1';
  } catch { /* nothing to move */ }
}
moveOld(); saved(); openShared(); addEventListener('hashchange', openShared);
