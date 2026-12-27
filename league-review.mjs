// Round reviews: published the day after a league's last game of the round. Postponed games are not waited for.
// Everything comes from the recorded scores, our own picks, the tables and the fixture list.
import fs from 'node:fs';
import { sameTeam } from './teams.mjs';
const TZ = 'Africa/Lagos';
const LEAGUES = ['Premier League', 'La Liga', 'Serie A', 'Bundesliga', 'Ligue 1', 'Championship', 'Eredivisie', 'Liga Portugal', 'Primeira Liga', 'Scottish Premiership', 'Trendyol Süper Lig', 'Süper Lig', 'Nigeria Professional Football League', 'NPFL', 'Saudi Pro League'];
const day = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(t);
const json = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const nice = (d, o = { day: 'numeric', month: 'long' }) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, ...o }).format(Date.parse(d));
const ord = (n) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
const join = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] || '');
const score = (g) => `${g.h} ${g.sc[0]}-${g.sc[1]} ${g.a}`;

export function addReviews(S) {
  const NOW = Date.now(), today = day(NOW);
  const history = Object.values(json('data/history.json', {})).filter((g) => Array.isArray(g.sc));
  const fixtures = Array.from({ length: 24 }, (_, i) => json(`data/${day(NOW + (i - 10) * 864e5)}.json`, { matches: [] }).matches).flat();
  const tables = Object.values(json('data/tables.json', { tables: {} }).tables);
  for (const lg of LEAGUES) {
    const games = history.filter((g) => g.lg === lg && g.d >= day(NOW - 70 * 864e5)).sort((a, b) => b.d.localeCompare(a.d));
    if (games.length < 4) continue;
    // the latest round: dates no more than a day apart, at most five days long
    const end = games[0].d, round = [games[0]];
    for (const g of games.slice(1)) {
      if (Date.parse(round.at(-1).d) - Date.parse(g.d) > 864e5 || Date.parse(end) - Date.parse(g.d) > 4 * 864e5) break;
      round.push(g);
    }
    const slug = `${end}-review-${lg.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    const pending = fixtures.some((m) => m.lg === lg && m.st !== 'FT' && m.st !== 'PST' && Date.parse(m.d) > NOW - 3 * 36e5 && day(Date.parse(m.d)) <= day(Date.parse(end) + 864e5));
    if (round.length < 4 || end >= today || pending || Date.parse(today) - Date.parse(end) > 4 * 864e5 || S.posts.some((p) => p.slug === slug)) continue;
    S.posts.unshift(write(lg, slug, end, round, games, fixtures, tables, today, NOW));
  }
}

// league table with this round taken back out, to show who moved
function movement(tables, round) {
  const has = (L, t) => L.rows.find((r) => sameTeam(r.full, t));
  const L = tables.find((x) => round.filter((g) => has(x, g.h) && has(x, g.a)).length >= round.length * 0.8);
  if (!L) return null;
  const before = L.rows.map((r) => ({ ...r }));
  for (const g of round) for (const [t, f, a] of [[g.h, g.sc[0], g.sc[1]], [g.a, g.sc[1], g.sc[0]]]) {
    const r = before.find((x) => sameTeam(x.full, t)); if (!r) continue;
    r.pts -= f > a ? 3 : f === a ? 1 : 0; r.gd -= f - a; r.gf -= f;
  }
  before.sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf);
  const moves = L.rows.map((r) => ({ t: r.team, now: r.pos, pts: r.pts, was: before.findIndex((x) => x.full === r.full) + 1 }));
  return { moves, rows: L.rows };
}

function write(lg, slug, end, round, games, fixtures, tables, today, NOW) {
  const pick = (salt, l) => l[hash(salt + slug) % l.length];
  const goals = round.reduce((q, g) => q + g.sc[0] + g.sc[1], 0), avg = goals / round.length;
  const older = games.filter((g) => !round.includes(g)), usual = older.length >= 10 ? older.reduce((q, g) => q + g.sc[0] + g.sc[1], 0) / older.length : null;
  const picks = round.filter((g) => g.p?.o), hit = picks.filter((g) => g.p.o[3] === 1).length;
  const misses = picks.filter((g) => g.p.o[3] === 0).sort((a, b) => b.p.o[1] - a.p.o[1]);
  const backed = (g) => (g.p.o[0] === 0 ? g.h : g.p.o[0] === 2 ? g.a : 'the draw');
  const big = [...round].sort((a, b) => Math.abs(b.sc[0] - b.sc[1]) - Math.abs(a.sc[0] - a.sc[1]) || b.sc[0] + b.sc[1] - a.sc[0] - a.sc[1])[0];
  const mv = movement(tables, round);
  const shock = misses[0]?.p.o[1] >= 55 ? misses[0] : null;

  const title = shock ? pick('t', [`${lg}: ${score(shock)} catches our pick out`, `${lg} review: ${score(shock)} upsets the script`, `${score(shock)}: the ${lg} result we got wrong`])
    : mv && mv.moves.find((m) => m.now === 1 && m.was > 1) ? `${lg}: ${mv.moves.find((m) => m.now === 1).t} go top after the round`
    : avg >= 3.3 ? `${lg}: a round full of goals, ${goals} in ${round.length} games`
    : picks.length && hit === picks.length ? `${lg}: the form sides deliver across the board`
    : Math.abs(big.sc[0] - big.sc[1]) >= 3 ? `${lg} review: ${score(big)} stands out` : `${lg} review: ${score(big)} and the rest of the round`;

  const paras = [];
  const span = round.at(-1).d === end ? nice(end) : `${nice(round.at(-1).d, { day: 'numeric' })} to ${nice(end)}`;
  if (shock) {
    paras.push(`${pick('a', ['The result that will be talked about is', 'One scoreline did the damage:', 'Start with the one we got wrong:'])} ${score(shock)}. We had ${backed(shock)} at ${shock.p.o[1]}%, priced ${shock.p.o[2].toFixed(2)}, and it did not happen.${misses.length > 1 ? ` It was not alone: ${join(misses.slice(1, 3).map(score))} also went against our pick.` : ''}`);
  }
  if (picks.length) paras.push(`Across ${picks.length} games from ${span}, our result pick landed ${hit} time${hit === 1 ? '' : 's'}. ${hit / picks.length >= 0.7 ? 'This was a round that largely behaved.' : hit / picks.length <= 0.4 ? 'That is a poor return, and a reminder of how quickly a settled-looking card can turn.' : 'A middling return: enough went to plan to tempt, enough did not to punish long slips.'}`);
  paras.push(`${Math.abs(big.sc[0] - big.sc[1]) >= 2 ? `The most one-sided game was ${score(big)}.` : 'No side won by more than a single goal, so margins were fine everywhere.'} The round produced ${goals} goals, ${avg.toFixed(1)} a game${usual ? (Math.abs(avg - usual) < 0.35 ? `, close to the recent norm of ${usual.toFixed(1)}` : `, ${avg > usual ? 'well above' : 'well below'} the recent norm of ${usual.toFixed(1)}`) : ''}.`);
  const surprise = round.filter((g) => g.p?.o && g.p.o[0] !== 1 && g.sc[0] === g.sc[1] && g !== shock);
  if (surprise.length) paras.push(`Points slipped away from sides we leaned to: ${surprise.slice(0, 3).map((g) => `${backed(g)} in ${score(g)}`).join('; ')}.`);

  if (mv) {
    const leader = mv.moves.find((m) => m.now === 1), second = mv.moves.find((m) => m.now === 2);
    const up = [...mv.moves].sort((a, b) => (b.was - b.now) - (a.was - a.now))[0], down = [...mv.moves].sort((a, b) => (a.was - a.now) - (b.was - b.now))[0];
    const bits = [`${leader.t} ${leader.was === 1 ? 'stay' : 'move'} top on ${leader.pts} points, ${leader.pts === second.pts ? `level with ${second.t}` : `${leader.pts - second.pts} clear of ${second.t}`}.`];
    if (up.was > up.now) bits.push(`The biggest climb belongs to ${up.t}, from ${ord(up.was)} to ${ord(up.now)}.`);
    if (down.was < down.now) bits.push(`${down.t} slid from ${ord(down.was)} to ${ord(down.now)}.`);
    bits.push(`At the bottom, ${join(mv.moves.slice(-3).map((m) => `${m.t} (${m.pts})`))} have the work to do.`);
    paras.push(bits.join(' '));
  }
  const next = fixtures.filter((m) => m.lg === lg && m.st === 'NS' && Date.parse(m.d) > NOW).sort((a, b) => a.d.localeCompare(b.d)).slice(0, 10);
  if (next.length) {
    const tight = next.filter((m) => m.o).sort((a, b) => Math.abs(a.o[0] - a.o[2]) - Math.abs(b.o[0] - b.o[2]))[0];
    const hurt = shock && next.find((m) => [m.h, m.a].includes(backed(shock)));
    const bits = [];
    if (hurt) bits.push(`Watch how ${backed(shock)} respond when they face ${hurt.h === backed(shock) ? hurt.a : hurt.h} on ${nice(hurt.d, { weekday: 'long' })}.`);
    if (tight) bits.push(`The closest call coming up is ${tight.h} v ${tight.a} on ${nice(tight.d, { weekday: 'long', day: 'numeric', month: 'long' })}, priced ${tight.o[0].toFixed(2)} and ${tight.o[2].toFixed(2)}.`);
    const short = next.filter((m) => m.o).sort((a, b) => Math.min(a.o[0], a.o[2]) - Math.min(b.o[0], b.o[2]))[0];
    if (short && short !== tight) { const s = short.o[0] <= short.o[2] ? short.h : short.a; bits.push(`${s} are the shortest price of the next set at ${Math.min(short.o[0], short.o[2]).toFixed(2)}.`); }
    if (bits.length) paras.push(bits.join(' '));
  }
  const top = shock || big;
  return { v: 4, kind: 'review', type: 'review', slug, date: today, team: '', home: top.h, away: top.a, title, paras, body: paras, big: [`${top.sc[0]}-${top.sc[1]}`, 'story of the round'], form: '', odds: null, league: lg, links: { h: top.h, a: top.a, lg, d: end } };
}
