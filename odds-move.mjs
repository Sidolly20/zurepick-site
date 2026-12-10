// How a match's 1X2 price has moved, from our daily records (each data/YYYY-MM-DD.json keeps that day's prices).
// Shows only when the price has actually changed between two or more days; otherwise returns ''.
import fs from 'node:fs';
import path from 'node:path';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let SNAPS = null;
function snaps() {
  if (SNAPS) return SNAPS;
  SNAPS = new Map();
  const dir = path.join(process.cwd(), 'data');
  let files = [];
  try { files = fs.readdirSync(dir).filter((f) => /^20\d\d-\d\d-\d\d\.json$/.test(f)).sort(); } catch {}
  for (const f of files) {
    const day = f.slice(0, 10);
    let ms = [];
    try { ms = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).matches || []; } catch { continue; }
    for (const m of ms) {
      if (!m || !m.id || !Array.isArray(m.o) || m.o.length !== 3) continue;
      if (!SNAPS.has(m.id)) SNAPS.set(m.id, []);
      const arr = SNAPS.get(m.id);
      if (!arr.length || arr[arr.length - 1].o.join() !== m.o.join()) arr.push({ day, o: m.o });
    }
  }
  return SNAPS;
}
const f2 = (x) => Number(x).toFixed(2);

export function renderOddsMovement({ m, h, a }) {
  const arr = snaps().get(m?.id) || [];
  if (arr.length < 2) return '';
  const first = arr[0].o, last = arr[arr.length - 1].o;
  const names = [h + ' win', 'Draw', a + ' win'];
  const deltas = last.map((x, i) => x - first[i]);
  const big = deltas.map((d, i) => [Math.abs(d), i]).sort((x, y) => y[0] - x[0])[0];
  const i = big[1], dir = deltas[i] < 0 ? 'shortened' : 'drifted out';
  const rows = arr.map((s) => `<tr><th scope="row">${esc(s.day)}</th>${s.o.map((x) => `<td>${f2(x)}</td>`).join('')}</tr>`).join('');
  return `<section class="mx-card" id="movement"><h2>How the price has moved</h2>` +
    `<div class="sc"><table class="cmp"><thead><tr><th>Day</th><th>${esc(h)}</th><th>Draw</th><th>${esc(a)}</th></tr></thead><tbody>${rows}</tbody></table></div>` +
    `<p>${esc(names[i])} have ${dir === 'shortened' ? 'been backed' : 'drifted'}: the price went from ${f2(first[i])} to ${f2(last[i])} across ${arr.length} recorded days. ${dir === 'shortened' ? 'The market has moved toward them.' : 'The market has moved away from them.'}</p>` +
    '</section>';
}
