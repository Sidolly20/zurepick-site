// Renders the "team news" blocks from data/news.json (written by collect-news.mjs).
// Every function returns '' when there are no fresh headlines, so no empty heading is ever printed.
import fs from 'node:fs';
import path from 'node:path';
import { teamKey } from './teams.mjs';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FRESH_DAYS = 7;

let STORE = null;
function store() {
  if (STORE) return STORE;
  try { STORE = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data/news.json'), 'utf8')); } catch { STORE = {}; }
  STORE.teams ||= {};
  return STORE;
}
// Tests can swap the data in.
export function _setStoreForTest(s) { STORE = s; }

// What kind of headline is it? Order matters: the first rule that matches wins.
const KINDS = [
  ['fitness', 'Fitness', /\b(injur\w*|ruled out|sidelined|doubt\w*|fitness|knock|setback|hamstring|ankle|knee|muscle|back in training|fit again|return(s|ed)? (from|to) (injury|training)|out for|miss(es)? (the|out)|unavailable|absence|absent)\b/i],
  ['ban', 'Suspension', /\b(suspen\w+|red card|sent off|banned|ban\b|disciplin\w+)\b/i],
  ['coach', 'Manager', /\b(manager|head coach|coach|boss|press conference|sacked|appoint\w*|interim|tactics?)\b/i],
  ['deal', 'Transfer', /\b(transfer|signs?|signing|loan|bid|deal|contract|extension|target)\b/i],
  ['look', 'Preview', /\b(preview|predicted|line-?up|team news|how .* could line up|what to expect|odds|prediction)\b/i],
];
export function kindOf(title) {
  for (const [id, label, re] of KINDS) if (re.test(title)) return { id, label };
  return { id: 'news', label: 'News' };
}

function fresh(name) {
  const rec = store().teams[teamKey(name)];
  const now = Date.now();
  return (rec?.items || []).filter((x) => now - x.ts <= FRESH_DAYS * 864e5).sort((a, b) => b.ts - a.ts);
}
export const freshNews = fresh;

export function ago(ts, now = Date.now()) {
  const h = Math.max(0, Math.round((now - ts) / 36e5));
  if (h < 1) return 'just now';
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

const li = (x, now) => {
  const k = kindOf(x.title);
  return `<li class="tn-i tn-${k.id}"><span class="tn-k">${k.label}</span><a href="${esc(x.url)}" target="_blank" rel="nofollow noopener noreferrer">${esc(x.title)}</a><small>${esc(x.source || 'News')} · ${ago(x.ts, now)}</small></li>`;
};
const NOTE = 'Headlines link to the publishers who wrote them. We do not confirm injuries or line-ups, so check the club’s official channels close to kick-off.';

// How many of a club's recent headlines are about availability.
export function availabilitySignal(name) {
  const items = fresh(name);
  const n = items.filter((x) => ['fitness', 'ban'].includes(kindOf(x.title).id)).length;
  return { total: items.length, availability: n };
}

export function renderMatchNews({ h, a, now = Date.now() }) {
  const H = fresh(h).slice(0, 4), A = fresh(a).slice(0, 4);
  if (!H.length && !A.length) return '';
  const col = (name, items) => `<div class="tn-col"><h3>${esc(name)}</h3>${items.length ? `<ul class="tn-l">${items.map((x) => li(x, now)).join('')}</ul>` : '<p class="mut">No fresh headlines in the past week.</p>'}</div>`;
  return `<section class="mx-card tn" id="news"><h2>Team news: latest headlines</h2><div class="tn-cols">${col(h, H)}${col(a, A)}</div><p class="mut">${NOTE}</p></section>`;
}

export function renderTeamNews({ team, now = Date.now() }) {
  const items = fresh(team).slice(0, 5);
  if (!items.length) return '';
  const sig = availabilitySignal(team);
  const lead = sig.availability ? (sig.total === 1 ? `The one recent headline about ${esc(team)} is about fitness or availability.` : `${sig.availability} of the last ${sig.total} headlines about ${esc(team)} mention fitness or availability.`) : `Here is what is being written about ${esc(team)} this week.`;
  return `<h2>${esc(team)} team news this week</h2><p>${lead}</p><ul class="tn-l">${items.map((x) => li(x, now)).join('')}</ul><p class="mut">${NOTE}</p>`;
}

// For league pages: the freshest availability stories first, then everything else, one line per club.
export function renderLeagueNews({ league, rows, now = Date.now() }) {
  const all = [];
  for (const r of rows || []) for (const x of fresh(r.team).slice(0, 2)) all.push({ ...x, team: r.team });
  if (all.length < 3) return '';
  const weight = (x) => (['fitness', 'ban'].includes(kindOf(x.title).id) ? 1 : 0);
  all.sort((a, b) => weight(b) - weight(a) || b.ts - a.ts);
  const seen = new Set(), pick = [];
  for (const x of all) { if (seen.has(x.team)) continue; seen.add(x.team); pick.push(x); if (pick.length >= 8) break; }
  return `<section class="prose tn tn-league"><h2>${esc(league)} team news this week</h2><ul class="tn-l">${pick.map((x) => `<li class="tn-i tn-${kindOf(x.title).id}"><span class="tn-k">${esc(x.team)}</span><a href="${esc(x.url)}" target="_blank" rel="nofollow noopener noreferrer">${esc(x.title)}</a><small>${esc(x.source || 'News')} · ${ago(x.ts, now)}</small></li>`).join('')}</ul><p class="mut">${NOTE}</p></section>`;
}
