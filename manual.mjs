// Manual picks from the admin (data/overrides.json). With no file, or no handpicked slips, nothing changes and the site builds as before.
import fs from 'node:fs';
import { normalize, handpickCombo, isHandpick } from './overrides.mjs';
const DATA_DIR = () => process.env.DATA_DIR || 'data';
let cache = null;
export function manual() {
  if (!cache) { try { cache = normalize(JSON.parse(fs.readFileSync(`${DATA_DIR()}/overrides.json`, 'utf8'))); } catch { cache = normalize(null); } }
  return cache;
}
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Same price rule as the admin: the bookmaker's price with the margin removed.
export function legPrice(m, k, i) {
  const arr = m[k]; if (!arr || arr.some((x) => !(x > 1)) || arr[i] == null) return null;
  const s = arr.reduce((t, x) => t + 1 / x, 0);
  return { od: arr[i], c: Math.round((1 / arr[i] / s) * 100) };
}

// Replaces each handpicked 2, 3 or 5 odds slip; the automatic ones stay as they are.
export function applyManualCombos(list, ms, now, isOpen) {
  const o = manual(); if (!Object.keys(o.slips).length) return list;
  const open = ms.filter((m) => isOpen(m, now));
  return list.map((c) => (isHandpick(o, c.target) ? handpickCombo(o, c.target, open, legPrice) : c));
}

// Jackpot: the chosen games, each with its strongest pick (same idea as the automatic jackpot). auto = the automatic slip or null.
export function applyManualJackpot(auto, ms, now, { isOpen, pick }) {
  const o = manual(); if (!o.jackpot?.handpick) return auto;
  const byId = new Map(ms.map((m) => [String(m.id), m])), legs = [];
  for (const id of o.jackpot.ids) {
    const m = byId.get(id); if (!m || !isOpen(m, now)) continue;
    let best = null;
    for (const k of ['o', 'dc', 'ou', 'o15', 'bt']) { const p = pick(m, k); if (p && !p.model && p.od) if (!best || p.c > best.c || (p.c === best.c && p.od > best.od)) best = { m, k, i: p.i, od: p.od, c: p.c, p: p.c / 100 }; }
    if (best) legs.push(best);
  }
  if (!legs.length) return null;
  legs.sort((a, b) => Date.parse(a.m.d) - Date.parse(b.m.d));
  return { legs, od: legs.reduce((t, x) => t * x.od, 1), pr: legs.reduce((t, x) => t * x.p, 1), minC: Math.min(...legs.map((x) => x.c)), pool: ms.length };
}

// The site's banner, shown above the header on every page when switched on.
export function bannerHtml() {
  const b = manual().banner; if (!b || !b.on || !b.text) return '';
  const txt = esc(b.text), safe = /^https?:\/\//.test(b.link || '');
  const inner = safe ? `<a href="${esc(b.link)}" style="color:inherit;font-weight:700;text-decoration:underline">${txt}</a>` : `<b>${txt}</b>`;
  return `<div class="zp-banner" role="note" style="background:#1d6b3f;color:#fff;text-align:center;padding:8px 12px;font:600 14px/1.3 system-ui,sans-serif">${inner}</div>`;
}

// Writes the automatic jackpot's game ids, so the admin can show them. Written even when manual is on.
export function saveAutoJackpot(slip) {
  const ids = slip ? slip.legs.map((x) => String(x.m.id)) : [];
  fs.mkdirSync(DATA_DIR(), { recursive: true });
  fs.writeFileSync(`${DATA_DIR()}/jackpot-auto.json`, JSON.stringify({ t: Date.now(), ids }) + '\n');
}
