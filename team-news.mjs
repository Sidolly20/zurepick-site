// Team events for match pages, read from data/team-news.json (filled by a person, or later by a feed).
// Each item: { "team": "Real Madrid", "date": "2026-12-08", "kind": "injury" | "return" | "crisis" | "signing" | "manager" | "other",
//              "text": "Vinicius Jr is ruled out for the weekend with a hamstring problem.", "source": "Club website" }
// Only items within 14 days of kick-off are shown. No file, or no matching item, means nothing is printed.
import fs from 'node:fs';
import path from 'node:path';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const DAY = 86400000;
let ITEMS = null;
function items() {
  if (ITEMS) return ITEMS;
  try { ITEMS = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data/team-news.json'), 'utf8')); }
  catch { ITEMS = []; }
  if (!Array.isArray(ITEMS)) ITEMS = [];
  return ITEMS;
}
const KIND = { injury: 'Injury', return: 'Back in training', crisis: 'Off the pitch', signing: 'Squad', manager: 'Manager', other: 'Update' };

function forTeam(team, kickoff) {
  const t = new Date(kickoff).getTime();
  return items()
    .filter((x) => x && norm(x.team) === norm(team) && x.text && x.date)
    .filter((x) => Math.abs(new Date(x.date).getTime() - t) <= 14 * DAY)
    .sort((x, y) => new Date(y.date) - new Date(x.date))
    .slice(0, 4);
}
function line(x) {
  const src = esc(x.source || '');   // source name as plain text: no outbound links
  return `<li><b>${esc(KIND[x.kind] || 'Update')}.</b> ${esc(x.text)}${src ? ` <span class="mut">(${src}, ${esc(x.date)})</span>` : ''}</li>`;
}

export function renderTeamNews({ h, a, kickoff }) {
  if (!kickoff) return '';
  const hh = forTeam(h, kickoff), aa = forTeam(a, kickoff);
  if (!hh.length && !aa.length) return '';
  const block = (team, list) => list.length ? `<h3>${esc(team)}</h3><ul>${list.map(line).join('')}</ul>` : '';
  return `<section class="mx-card" id="news"><h2>Team news</h2>${block(h, hh)}${block(a, aa)}</section>`;
}
