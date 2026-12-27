// Match Day Notes: writes at most one post a day from real events. No AI. Saved posts never change.
import fs from 'node:fs';
import { sameTeam } from './teams.mjs';
import { story } from './note-story.mjs';
import { addResults } from './result-notes.mjs';
const TZ = 'Africa/Lagos', STORE = 'data/match-notes.json', NOW = Date.now();
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const day = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(t);
const hour = +new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(NOW);
const S = read(STORE, { posts: [], first: {}, tried: 0 });
const save = () => fs.writeFileSync(STORE, JSON.stringify(S));
const fixtures = [0, 1].flatMap((o) => read(`data/${day(NOW + o * 864e5)}.json`, { matches: [] }).matches)
  .filter((m) => m.st === 'NS' && Date.parse(m.d) > NOW + 36e5 && !/women|u\d\d|youth/i.test(m.lg));
// remember the first price seen, to spot big moves later
const first = {}; for (const m of fixtures) if (m.o) first[m.id] = S.first[m.id] || m.o; S.first = first;

const today = day(NOW);
addResults(S);
const redo = S.posts.find((p) => !p.kind && p.date === today && !(p.v >= 3));
if (!redo && (S.posts.some((p) => !p.kind && p.date === today) || hour < 7 || NOW - S.tried < 3 * 36e5)) { save(); process.exit(0); }
S.tried = NOW;

const tables = read('data/tables.json', { tables: {} }).tables;
// every finished league game this season, as [date, home, away, homeGoals, awayGoals]
async function season(code) {
  if (process.env.NOTES_RESULTS) return read(process.env.NOTES_RESULTS, {})[code] || [];
  if (!process.env.FOOTBALL_DATA_KEY) return [];
  await new Promise((r) => setTimeout(r, 7000)); // free key: 10 requests a minute
  try {
    const r = await fetch(`https://api.football-data.org/v4/competitions/${code}/matches?status=FINISHED`, { headers: { 'X-Auth-Token': process.env.FOOTBALL_DATA_KEY }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) return [];
    return (await r.json()).matches.map((x) => [x.utcDate.slice(0, 10), x.homeTeam.name, x.awayTeam.name, x.score.fullTime.home, x.score.fullTime.away]);
  } catch { return []; }
}
// a team's games, newest first, only if they add up exactly to its league table row
function games(all, row) {
  const g = all.filter((x) => x[1] === row.full || x[2] === row.full).sort((a, b) => b[0].localeCompare(a[0]))
    .map((x) => { const home = x[1] === row.full, f = home ? x[3] : x[4], a = home ? x[4] : x[3]; return { f, a, home, opp: home ? x[2] : x[1], r: f > a ? 'W' : f < a ? 'L' : 'D' }; });
  const n = (r) => g.filter((x) => x.r === r).length, sum = (k) => g.reduce((t, x) => t + x[k], 0);
  return g.length === row.p && n('W') === row.w && n('D') === row.d && n('L') === row.l && sum('f') === row.gf && sum('a') === row.ga ? g : null;
}
const run = (g, test) => { let i = 0; while (i < g.length && test(g[i])) i++; return i; };
const H2H = read('data/h2h.json', {});
const found = [];
const add = (type, score, m, team, facts) => found.push({ type, score, m, team, facts });

for (const [slug, t] of Object.entries(tables)) {
  const here = fixtures.map((m) => ({ m, h: t.rows.find((r) => sameTeam(r.full, m.h)), a: t.rows.find((r) => sameTeam(r.full, m.a)) })).filter((x) => x.h && x.a && x.h !== x.a);
  if (!here.length) continue;
  const all = await season(t.code);
  for (const { m, h, a } of here) {
    for (const [row, other, team] of [[h, a, m.h], [a, h, m.a]]) {
      const g = games(all, row); if (!g) continue;
      const og = games(all, other);
      const base = { league: t.name, oppPts: other.pts, oppLast: og ? og.slice(0, 5).map((x) => x.r).join('') : '', pos: row.pos, pts: row.pts, opp: team === m.h ? m.a : m.h, oppPos: other.pos, form: g.slice(0, 5).map((x) => x.r).join('') };
      const kinds = [['unbeaten', 6, (x) => x.r !== 'L'], ['wins', 4, (x) => x.r === 'W'], ['winless', 6, (x) => x.r !== 'W'], ['scoring', 10, (x) => x.f > 0], ['shutouts', 3, (x) => x.a === 0]];
      for (const [type, min, test] of kinds) {
        const n = run(g, test); if (n < min) continue;
        const s = g.slice(0, n), count = (r) => s.filter((x) => x.r === r).length;
        add(type, (n / min) * 10 + (type === 'wins' ? 4 : 0), m, team, { ...base, n, whole: n === g.length, w: count('W'), d: count('D'), l: count('L'), gf: s.reduce((q, x) => q + x.f, 0), ga: s.reduce((q, x) => q + x.a, 0), last: g[0], pts3: count('W') * 3 + count('D'), split: [true, false].map((at) => { const x = g.filter((y) => y.home === at); return [at, x.length, x.filter((y) => y.r === 'W').length, x.filter((y) => y.r === 'D').length, x.filter((y) => y.r === 'L').length]; }).find((x) => x[0] === (team === m.h)) });
      }
    }
    const [top, low, tm] = h.pos < a.pos ? [h, a, m.h] : [a, h, m.a];
    if (top.pos <= 3 && low.pos >= t.rows.length - 3 && top.p >= 8) add('mismatch', 11, m, tm, { league: t.name, pos: top.pos, pts: top.pts, opp: tm === m.h ? m.a : m.h, oppPos: low.pos, gap: top.pts - low.pts });
  }
}
for (const m of fixtures) {
  const rec = Object.values(H2H).find((v) => v.names?.some((n) => sameTeam(n, m.h)) && v.names.some((n) => sameTeam(n, m.a)));
  if (rec) for (const team of [m.h, m.a]) {
    const s = rec.list.map((x) => { const home = sameTeam(x[1], team); return (home ? x[3] - x[4] : x[4] - x[3]); });
    let n = 0; while (n < s.length && s[n] >= 0) n++;
    const w = s.slice(0, n).filter((v) => v > 0).length;
    if (n >= 5 && w >= 3) add('h2h', 8 + n, m, team, { opp: team === m.h ? m.a : m.h, n, w, d: n - w, since: rec.list[n - 1][0].slice(0, 4) });
  }
  const was = S.first[m.id];
  if (was && m.o) for (const i of [0, 2]) {
    const jump = 100 / m.o[i] - 100 / was[i];
    if (jump >= 8) add('move', 6 + jump / 2, m, i ? m.a : m.h, { opp: i ? m.h : m.a, from: was[i].toFixed(2), to: m.o[i].toFixed(2) });
  }
}

// pick the strongest story, but not the same team or story type as recently
const recent = S.posts.filter((p) => p !== redo && !p.kind).slice(0, 10);
const best = found.filter((c) => !recent.some((p) => p.team === c.team))
  .map((c) => ({ ...c, score: c.score - recent.slice(0, 3).filter((p) => p.type === c.type).length * 5 - (c.m.li >= 100000 ? 4 : 0) }))
  .sort((a, b) => b.score - a.score)[0];
console.log(`Notes: ${found.length} stories found` + (best ? `, writing "${best.type}" on ${best.team}` : ', nothing to write'));
if (best) {
  const { type, team, m, facts: f } = best;
  const used = S.posts.slice(0, 8).map((p) => p.used || []).flat();
  let seed = [...today + team].reduce((t, c) => (t * 31 + c.charCodeAt(0)) >>> 0, 7); const chosen = [];
  const say = (key, list) => { let i = (seed = (seed * 48271) % 2147483647) % list.length; for (let k = 0; k < list.length && used.includes(key + i); k++) i = (i + 1) % list.length; chosen.push(key + i); return list[i]; };
  const ord = (n) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
  const when = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'long', hour: '2-digit', minute: '2-digit' }).format(Date.parse(m.d)).replace(' at ', ' ').replace(',', '');
  const span = f.whole ? 'every league game this season' : `their last ${f.n} league games`;
  const short = (n) => String(n).replace(/\s+(FC|AFC|CF)$/, '');
  const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const T = {
    unbeaten: [[`${team} stretch unbeaten run to ${f.n}`, `${f.n} league games without defeat for ${team}`], [`${team} are unbeaten in ${span}, winning ${f.w} and drawing ${f.d}. They have scored ${f.gf} goals and conceded ${f.ga} in that time.`]],
    wins: [[`${team} make it ${f.n} wins in a row`, `${f.n} straight league wins for ${team}`], [`${team} have won ${span}, scoring ${f.gf} goals and conceding ${f.ga}.`]],
    winless: [[`${team} still searching for a win`, `No win in ${f.n} league games for ${team}`], [`${team} have not won any of ${span}, with ${many(f.d, 'draw')} and ${many(f.l, 'defeat')}.`]],
    scoring: [[`${team} keep finding the net`, `Goals in ${f.n} straight games for ${team}`], [`${team} have scored in ${span}, ${f.gf} goals in all.`]],
    shutouts: [[`${team} have shut the door`, `${f.n} clean sheets in a row for ${team}`], [`${team} have not conceded in ${span}.`]],
    mismatch: [[`${ord(f.pos)} meets ${ord(f.oppPos)} as ${team} face ${f.opp}`], [`${f.gap} points separate ${team} and ${f.opp} in the ${f.league}.`]],
    h2h: [[`${team} hold the upper hand over ${f.opp}`], [`In the last ${f.n} meetings on our record, going back to ${f.since}, ${team} have won ${f.w}, drawn ${f.d} and lost none.`]],
    move: [[`Price on ${team} shortens before ${f.opp} match`], [`${team} were ${f.from} to win when we first recorded the price. It is now ${f.to}.`]],
  }[type];
  const title = say(type + 't', T[0]), sec = [];
  const head = { h2h: 'The record', move: 'The price move', mismatch: 'The gap' }[type] || 'The run';
  sec.push([head, say(type + 'o', T[1])]);
  if (['unbeaten', 'wins', 'winless'].includes(type)) sec[0][1] += ` That is ${f.pts3} points from a possible ${f.n * 3}.`;
  const form = [];
  if (f.pos && type !== 'mismatch') form.push(`${team} sit ${ord(f.pos)} in the ${f.league} with ${f.pts} points.`);
  if (f.last) { const l = f.last; form.push(`Their latest result was a ${l.f}-${l.a} ${l.r === 'W' ? 'win' : l.r === 'L' ? 'defeat' : 'draw'} ${l.home ? 'at home to' : 'away at'} ${short(l.opp)}.`); }
  if (f.split?.[1]) { const [at, p, w, d, l] = f.split; form.push(`This match is ${at ? 'at home' : 'away'}, where their league record this season reads ${many(w, 'win')}, ${many(d, 'draw')} and ${many(l, 'defeat')} from ${many(p, 'game')}.`); }
  if (form.length) sec.push(['Where they stand', form.join(' ')]);
  const nx = [`${team} ${m.h === team ? 'host' : 'visit'} ${f.opp} on ${when.replace(/ (\d)/, ' at $1')} (WAT).`];
  if (f.oppPos && f.pos) nx.push(`The table has ${team} in ${ord(f.pos)} and ${f.opp} in ${ord(f.oppPos)}${f.oppPts != null ? ` on ${f.oppPts} points` : ''}.`);
  if (f.oppLast?.length === 5) { const c = (r) => [...f.oppLast].filter((x) => x === r).length; nx.push(`${f.opp} come into it with ${many(c('W'), 'win')}, ${many(c('D'), 'draw')} and ${many(c('L'), 'defeat')} from their last five league games.`); }
  sec.push(['Next match', nx.join(' ')]);
  const past = Object.values(H2H).find((v) => v.names?.some((n) => sameTeam(n, team)) && v.names.some((n) => sameTeam(n, f.opp)));
  if (type !== 'h2h' && past?.list.length >= 3) { const r = past.list.map((x) => (sameTeam(x[1], team) ? x[3] - x[4] : x[4] - x[3]));
    sec.push(['Past meetings', `In the last ${r.length} meetings on our record, going back to ${past.list.at(-1)[0].slice(0, 4)}, ${team} have won ${r.filter((v) => v > 0).length}, drawn ${r.filter((v) => v === 0).length} and lost ${r.filter((v) => v < 0).length}.`]); }
  if (m.o) { const i = team === m.h ? 0 : 2, inv = m.o.map((x) => 1 / x), t = inv[0] + inv[1] + inv[2], pc = (k) => Math.round((inv[k] / t) * 100);
    sec.push(['What the odds say', `${team} are priced at ${m.o[i].toFixed(2)}, the draw at ${m.o[1].toFixed(2)} and ${f.opp} at ${m.o[2 - i].toFixed(2)}. With the bookmaker’s margin removed, that is roughly ${pc(i)}% for ${team}, ${pc(1)}% for a draw and ${pc(2 - i)}% for ${f.opp}. A price is only an estimate, so none of these results is certain.`]); }
  const r = past?.list.length >= 3 && type !== 'h2h' ? past.list.map((x) => (sameTeam(x[1], team) ? x[3] - x[4] : x[4] - x[3])) : null;
  const side = team === m.h ? 0 : 2, inv = m.o?.map((x) => 1 / x);
  const body = story({ key: today + team, type, team, opp: f.opp, home: m.h === team, when: when.replace(/ (\d)/, ' at $1'), f, opening: sec[0][1],
    past: r && { n: r.length, since: past.list.at(-1)[0].slice(0, 4), w: r.filter((v) => v > 0).length, d: r.filter((v) => v === 0).length, l: r.filter((v) => v < 0).length },
    odds: m.o && { price: m.o[side].toFixed(2), pc: Math.round((inv[side] / (inv[0] + inv[1] + inv[2])) * 100) } });
  const big = { unbeaten: [f.n, 'games unbeaten'], wins: [f.n, 'wins in a row'], winless: [f.n, 'games without a win'], scoring: [f.n, 'games scoring'], shutouts: [f.n, 'clean sheets in a row'], mismatch: [f.gap, 'points apart'], h2h: [f.n, 'meetings unbeaten'], move: [f.to, 'to win, was ' + f.from] }[type];
  S.posts = S.posts.filter((p) => p !== redo);
  S.posts.unshift({ v: 3, paras: body, links: { h: m.h, a: m.a, lg: f.league || m.lg, d: day(Date.parse(m.d)) }, odds: m.o || null, league: f.league || m.lg, date: today, type, team, home: m.h, away: m.a, title, body, big, form: f.form || '', used: chosen });
  S.posts = S.posts.slice(0, 200);
}
save();
