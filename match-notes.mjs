// Match Day Notes: writes at most one post a day from real events. No AI. Saved posts never change.
import fs from 'node:fs';
import { sameTeam } from './teams.mjs';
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
if (S.posts.some((p) => p.date === today) || hour < 7 || NOW - S.tried < 3 * 36e5) { save(); process.exit(0); }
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
      const base = { league: t.name, pos: row.pos, pts: row.pts, opp: team === m.h ? m.a : m.h, oppPos: other.pos, form: g.slice(0, 5).map((x) => x.r).join('') };
      const kinds = [['unbeaten', 6, (x) => x.r !== 'L'], ['wins', 4, (x) => x.r === 'W'], ['winless', 6, (x) => x.r !== 'W'], ['scoring', 10, (x) => x.f > 0], ['shutouts', 3, (x) => x.a === 0]];
      for (const [type, min, test] of kinds) {
        const n = run(g, test); if (n < min) continue;
        const s = g.slice(0, n), count = (r) => s.filter((x) => x.r === r).length;
        add(type, (n / min) * 10 + (type === 'wins' ? 4 : 0), m, team, { ...base, n, whole: n === g.length, w: count('W'), d: count('D'), l: count('L'), gf: s.reduce((q, x) => q + x.f, 0), ga: s.reduce((q, x) => q + x.a, 0), last: g[0] });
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
const recent = S.posts.slice(0, 10);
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
  const T = {
    unbeaten: [[`${team} have not lost in ${f.n} league games`, `${f.n} without defeat for ${team}`], [`${team} are unbeaten in ${span}, with ${f.w} wins and ${f.d} draws.`, `Nobody in the ${f.league} has beaten ${team} across ${span}: ${f.w} won, ${f.d} drawn.`]],
    wins: [[`${team} have won ${f.n} in a row`, `${f.n} straight league wins for ${team}`], [`${team} have won ${span}, scoring ${f.gf} and conceding ${f.ga}.`, `It is ${f.n} league wins on the bounce for ${team}, by a combined score of ${f.gf}-${f.ga}.`]],
    winless: [[`${team} are still waiting for a win`, `No win in ${f.n} for ${team}`], [`${team} have not won any of ${span}: ${f.d} draws and ${f.l} defeats.`, `The wait goes on for ${team}, with ${f.d} draws and ${f.l} losses in ${span}.`]],
    scoring: [[`${team} keep finding the net`, `${f.n} league games, ${f.n} with a goal for ${team}`], [`${team} have scored in ${span}, ${f.gf} goals in all.`, `A blank has not happened to ${team} in ${span}. The count is ${f.gf} goals.`]],
    shutouts: [[`${team} have shut the door`, `${f.n} clean sheets in a row for ${team}`], [`${team} have not conceded in ${span}.`, `Opponents have gone ${f.n} league games without scoring against ${team}.`]],
    mismatch: [[`${ord(f.pos)} against ${ord(f.oppPos)}: ${team} meet ${f.opp}`, `${team} and ${f.opp} come from opposite ends`], [`${f.gap} points separate these two in the ${f.league}.`, `The ${f.league} table puts ${f.gap} points between ${team} and ${f.opp}.`]],
    h2h: [[`${f.opp} cannot get past ${team}`, `${team} hold the upper hand over ${f.opp}`], [`In the last ${f.n} meetings on our record, going back to ${f.since}, ${team} have won ${f.w}, drawn ${f.d} and lost none.`]],
    move: [[`The price on ${team} has dropped sharply`, `Why ${team} against ${f.opp} is one to watch`], [`${team} were ${f.from} to win when we first recorded the price. It is now ${f.to}.`, `The market has moved towards ${team}, from ${f.from} to ${f.to}.`]],
  }[type];
  const title = say(type + 't', T[0]), body = [say(type + 'o', T[1])];
  if (f.pos && type !== 'mismatch') body.push(say('pos', [`That has them ${ord(f.pos)} in the ${f.league} on ${f.pts} points.`, `They sit ${ord(f.pos)} with ${f.pts} points.`, `In the table it reads ${ord(f.pos)} place and ${f.pts} points.`]));
  if (f.last) body.push(say('last', [`Last time out it finished ${f.last.f}-${f.last.a} ${f.last.home ? 'at home to' : 'away at'} ${f.last.opp}.`, `Their most recent league result was ${f.last.f}-${f.last.a} ${f.last.home ? 'against' : 'away to'} ${f.last.opp}.`]));
  body.push(say('next', [`Next up is ${f.opp}${f.oppPos ? `, ${ord(f.oppPos)} in the table,` : ''} on ${when} (WAT).`, `${f.opp} are the next test on ${when} (WAT)${f.oppPos ? `, starting from ${ord(f.oppPos)} place` : ''}.`, `The next chapter comes against ${f.opp} on ${when} (WAT).`]));
  if (m.o) body.push(say('odds', [`Bookmakers price it at ${m.o[0].toFixed(2)} for ${m.h}, ${m.o[1].toFixed(2)} for the draw and ${m.o[2].toFixed(2)} for ${m.a}.`, `The 1X2 odds when this was written: ${m.h} ${m.o[0].toFixed(2)}, draw ${m.o[1].toFixed(2)}, ${m.a} ${m.o[2].toFixed(2)}.`]));
  const big = { unbeaten: [f.n, 'games unbeaten'], wins: [f.n, 'wins in a row'], winless: [f.n, 'games without a win'], scoring: [f.n, 'games scoring'], shutouts: [f.n, 'clean sheets in a row'], mismatch: [f.gap, 'points apart'], h2h: [f.n, 'meetings unbeaten'], move: [f.to, 'to win, was ' + f.from] }[type];
  S.posts.unshift({ date: today, type, team, home: m.h, away: m.a, title, body, big, form: f.form || '', used: chosen });
  S.posts = S.posts.slice(0, 120);
}
save();
