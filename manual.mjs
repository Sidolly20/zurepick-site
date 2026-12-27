// Manual picks from the admin (data/overrides.json). With no file, or no handpicked day, the site builds exactly as before.
import { normalize, handpickCombo, isHandpick, SLIP_TARGETS } from './overrides.mjs';
// This file also loads in the visitor's browser (render.js uses it), so it must not "import" Node tools.
const NODE = globalThis.process;
const fs = NODE?.getBuiltinModule?.('node:fs') || null; // null in the browser
if (NODE?.versions?.node && !fs) throw new Error('Node 22.3 or newer is needed to read the manual picks.');
const DATA_DIR = () => NODE?.env?.DATA_DIR || 'data';
const TZ = () => NODE?.env?.TZ_NAME || 'Africa/Lagos';
let cache = null;
export function manual() {
  if (!cache && !fs) return normalize(null);
  if (!cache) { try { cache = normalize(JSON.parse(fs.readFileSync(`${DATA_DIR()}/overrides.json`, 'utf8'))); } catch { cache = normalize(null); } }
  return cache;
}
export const dayKey = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ() }).format(t);
const dayName = (key) => new Date(key + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Same price rule as the admin: the bookmaker's price with the margin removed.
export function legPrice(m, k, i) {
  const arr = m[k]; if (!arr || arr.some((x) => !(x > 1)) || arr[i] == null) return null;
  const s = arr.reduce((t, x) => t + 1 / x, 0);
  return { od: arr[i], c: Math.round((1 / arr[i] / s) * 100) };
}

// One slip card per day for each 2, 3 or 5 odds slip. A handpicked day shows the chosen games; any other day shows the automatic slip for that day.
// Targets with no handpicked day keep the site's existing single slip.
export function applyManualCombos(list, ms, now, { isOpen, combos, dayOf = (m) => dayKey(Date.parse(m.d)) }) {
  const o = manual();
  if (!SLIP_TARGETS.some((t) => Object.keys(o.slips[t] || {}).length)) return list;
  const open = ms.filter((m) => isOpen(m, now));
  const days = [...new Set(open.map(dayOf))].sort();
  // targets that cannot be hand-edited (10 odds) keep their automatic slip
  const out = [];
  for (const T of SLIP_TARGETS) {
    const cur = list.filter((c) => c.target === T);
    if (!Object.keys(o.slips[T] || {}).length) { out.push(...cur); continue; }
    const before = out.length;
    for (const d of days) {
      const dayMs = open.filter((m) => dayOf(m) === d);
      const c = isHandpick(o, T, d) ? handpickCombo(o, T, d, dayMs, legPrice) : combos(dayMs, now, true).find((x) => x.target === T);
      if (c && c.legs.length) out.push({ ...c, target: T, label: `${T}+ odds · ${dayName(d)}`, day: d });
    }
    if (out.length === before) out.push(...cur);
  }
  out.push(...list.filter((c) => !SLIP_TARGETS.includes(c.target)));
  return out;
}

// The site's notice bar, above the header on every page. Switches itself off after its "hide after" day.
export function bannerHtml() {
  const b = manual().banner;
  if (!b || !b.on || !b.text) return '';
  if (b.hideAfter && dayKey(Date.now()) > b.hideAfter) return '';
  const [bg, fg] = { info: ['#16324a', '#dbeaff'], warn: ['#4a3a10', '#fff3c4'], promo: ['#1d6b3f', '#ffffff'] }[b.style] || ['#16324a', '#dbeaff'];
  const link = b.link && /^https:\/\//.test(b.link) ? ` <a href="${esc(b.link)}" style="color:inherit;font-weight:700;text-decoration:underline">${esc(b.linkText || 'Read more')}</a>` : '';
  const close = b.closable ? '<button type="button" aria-label="Close" onclick="this.parentNode.remove()" style="background:none;border:0;color:inherit;font-size:18px;cursor:pointer;margin-left:auto;padding:0 4px">×</button>' : '';
  return `<div class="zp-banner" role="note" style="background:${bg};color:${fg};display:flex;gap:10px;align-items:center;justify-content:center;padding:9px 14px;font:600 14px/1.35 system-ui,sans-serif;text-align:center"><span>${esc(b.text)}</span>${link}${close}</div>`;
}

// Jackpot: the strongest pick for each handpicked game that has not started. null = nothing handpicked for these games.
export function manualJackpotLegs(ms, now, { isOpen, pick }) {
  const o = manual(); if (!o.jackpot?.handpick) return null;
  const byId = new Map(ms.map((m) => [String(m.id), m])), chosen = o.jackpot.ids.map((id) => byId.get(id)).filter(Boolean), legs = [];
  if (!chosen.length) return null; // the list belongs to another round: use the automatic slip
  for (const m of chosen) {
    if (!isOpen(m, now)) continue;
    let best = null;
    for (const k of ['o', 'dc', 'ou', 'o15', 'bt']) { const p = pick(m, k); if (p && !p.model && p.od) if (!best || p.c > best.c || (p.c === best.c && p.od > best.od)) best = { m, k, i: p.i, od: p.od, c: p.c, p: p.c / 100 }; }
    if (best) legs.push(best);
  }
  return legs;
}

// Writes the current jackpot's game ids, so the admin can show them.
export function saveAutoJackpot(slip) {
  const ids = slip ? slip.legs.map((x) => String(x.m.id)) : [];
  fs.mkdirSync(DATA_DIR(), { recursive: true });
  fs.writeFileSync(`${DATA_DIR()}/jackpot-auto.json`, JSON.stringify({ t: Date.now(), ids }) + '\n');
}
