// Stories from finished games: shocks, heavy defeats, goal feasts, stumbles and big-club results.
// Only the scores, prices and earlier results in data/ are used. Nothing about the play is invented.
import fs from 'node:fs';
import { addReviews } from './league-review.mjs';
const TZ = 'Africa/Lagos', NOW = Date.now(), PER_DAY = 4;
const day = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(t);
const read = (d) => { try { return JSON.parse(fs.readFileSync(`data/${d}.json`, 'utf8')).matches; } catch { return []; } };
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const BIG = /^(Manchester (United|City)|Liverpool|Arsenal|Chelsea|Tottenham|FC Barcelona|Barcelona|Real Madrid|Atl[eé]tico Madrid|Bayern|FC Bayern|Borussia Dortmund|Juventus|Inter\b|AC Milan|Napoli|Paris Saint|FC Porto|Benfica|SL Benfica|Sporting CP|Ajax|Celtic|Rangers|Galatasaray|Al Ahly)/;
const done = (m) => ['FT', 'AET', 'PEN'].includes(m.st) && Array.isArray(m.sc) && !/women|u\d\d|youth/i.test(m.lg);

const pc = (a, b) => Math.round((a / b) * 100);
const num = (v) => v.toFixed(1);
let TABLES = [];
try { TABLES = Object.values(JSON.parse(fs.readFileSync('data/tables.json', 'utf8')).tables); } catch { /* no tables yet */ }
const place = (t) => { for (const L of TABLES) { const r = L.rows.find((x) => x.full === t || x.team === t || x.full === t + ' FC'); if (r) return r; } return null; };

// what the last few recorded games say about one side
function trend(all, t, upTo, second) {
  const g = all.filter((x) => x.d <= upTo && (x.h === t || x.a === t)).slice(0, 6).map((x) => { const h = x.h === t; return { f: x.sc[h ? 0 : 1], a: x.sc[h ? 1 : 0] }; });
  if (g.length < 3) return '';
  const w = g.filter((x) => x.f > x.a).length, d = g.filter((x) => x.f === x.a).length, f = g.reduce((q, x) => q + x.f, 0), a = g.reduce((q, x) => q + x.a, 0);
  const clean = g.filter((x) => !x.a).length, open = g.filter((x) => x.f + x.a > 2).length, k = g.length;
  const verdict = a / k >= 1.7 ? `The defence is the clear concern, shipping ${num(a / k)} goals a game.` : f / k >= 2 ? `The attack is carrying them at ${num(f / k)} goals a game.` : clean >= k / 2 ? `The foundation is defensive: ${clean} clean sheets in that spell.` : d >= k / 2 ? 'The trouble is turning level games into wins.' : f / k < 1 ? `Goals are scarce, only ${f} in ${k}.` : w >= k * 0.6 ? 'That is a side in good working order.' : 'It is a mixed picture, with no settled direction yet.';
  if (second) return `${t}’s own recent run reads ${w} won, ${d} drawn and ${k - w - d} lost across ${k} matches, with a goal record of ${f} for and ${a} against. ${verdict === 'It is a mixed picture, with no settled direction yet.' ? 'Neither a surge nor a slump shows in those numbers.' : verdict}`;
  return `Widen the view to ${t}’s last ${k} games on our record and there ${w === 1 ? 'is 1 win' : `are ${w} wins`}, ${d} drawn and ${k - w - d} lost, with ${f} scored and ${a} conceded. ${verdict} ${open >= k * 0.67 ? `Over 2.5 goals landed in ${open} of them.` : open <= k * 0.33 ? `Only ${open} of them went over 2.5 goals.` : ''}`.trim();
}

// how often favourites at a similar price have actually won lately
function likeThis(all, price) {
  const set = all.filter((g) => g.o && Math.abs(Math.min(g.o[0], g.o[2]) - price) <= 0.12);
  if (set.length < 15) return '';
  const won = set.filter((g) => (g.o[0] <= g.o[2] ? g.sc[0] > g.sc[1] : g.sc[1] > g.sc[0])).length, drew = set.filter((g) => g.sc[0] === g.sc[1]).length;
  return `For perspective, ${set.length} recent favourites on our record were priced close to ${price.toFixed(2)}. They won ${won} (${pc(won, set.length)}%), drew ${drew} and lost ${set.length - won - drew}. ${pc(won, set.length) >= 65 ? 'So a slip-up at that price is the exception, though far from unheard of.' : 'A price like that is much less of a safeguard than it looks.'}`;
}

function nextUp(t) {
  for (let i = 0; i < 15; i++) {
    const m = read(day(NOW + i * 864e5)).find((x) => x.st === 'NS' && Date.parse(x.d) > NOW && (x.h === t || x.a === t));
    if (!m) continue;
    const when = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' }).format(Date.parse(m.d));
    const price = m.o?.[m.h === t ? 0 : 2];
    return `${t} ${m.h === t ? 'are at home to' : 'travel to'} ${m.h === t ? m.a : m.h} on ${when}${price ? `, currently ${price.toFixed(2)} to win` : ''}.`;
  }
  return '';
}

export function addResults(S) {
  const days = Array.from({ length: 40 }, (_, i) => day(NOW - i * 864e5));
  const all = days.flatMap(read).filter(done).sort((a, b) => b.d.localeCompare(a.d));
  const today = days[0], have = new Set(S.posts.map((p) => p.mid).filter(Boolean));
  let room = PER_DAY - S.posts.filter((p) => p.kind === 'result' && p.date === today).length;
  S.posts = S.posts.map((p) => {
    if (p.kind !== 'result' || p.v >= 4) return p;
    const m = all.find((g) => g.id === p.mid); if (!m) return p;
    const fav = m.o ? (m.o[0] <= m.o[2] ? 0 : 2) : null, win = m.sc[0] > m.sc[1] ? 0 : m.sc[1] > m.sc[0] ? 2 : null;
    const fresh = article({ m, type: p.type, win, fav, price: m.o && win !== null ? m.o[win] : null, team: win === 2 ? m.a : m.h, opp: win === 2 ? m.h : m.a }, all, p.date);
    return { ...fresh, slug: p.slug, title: p.title };
  });
  addTrend(S, all, today);
  addReviews(S);
  const stories = all.filter((m) => Date.parse(m.d) > NOW - 36 * 36e5 && !have.has(m.id)).map((m) => {
    const [x, y] = m.sc, o = m.o, margin = Math.abs(x - y), goals = x + y;
    const win = x > y ? 0 : y > x ? 2 : null, team = win === 2 ? m.a : m.h, opp = win === 2 ? m.h : m.a;
    const big = BIG.test(m.h) || BIG.test(m.a), price = o && win !== null ? o[win] : null;
    const fav = o ? (o[0] <= o[2] ? 0 : 2) : null;
    let type, score = big ? 20 : 0;
    if (price >= 3.5) { type = 'shock'; score += 12 + price; }
    else if (win === null && o && o[fav] <= 1.55) { type = 'stumble'; score += 11; }
    else if (margin >= 4) { type = 'rout'; score += 10 + margin; }
    else if (goals >= 6) { type = 'goals'; score += 9 + goals; }
    else if (big) { type = win === null ? 'level' : BIG.test(opp) ? 'loss' : 'win'; }
    return type && { m, type, team, opp, win, fav, price, score };
  }).filter(Boolean).sort((a, b) => b.score - a.score);

  for (const s of stories) {
    if (room <= 0) break;
    const same = S.posts.filter((p) => p.kind === 'result' && p.date === today && p.type === s.type).length;
    if (same >= 2) continue;
    S.posts.unshift(article(s, all, today)); room--;
  }
  S.posts = S.posts.slice(0, 200);
}

function article({ m, type, team, opp, win, fav, price }, all, today) {
  const key = String(m.id), pick = (salt, l) => l[hash(salt + key) % l.length];
  const [x, y] = m.sc, sc = win === 2 ? `${y}-${x}` : `${x}-${y}`, where = team === m.h ? 'at home' : 'away';
  const favName = fav === 2 ? m.a : m.h, other = fav === 2 ? m.h : m.a;
  const loser = opp;
  const title = {
    shock: pick('t', [`${team} upset ${opp} ${sc}`, `${opp} stunned by ${team}`, `${team} tear up the odds against ${opp}`]),
    stumble: pick('t', [`${favName} held ${x}-${y} by ${other}`, `${other} take a point off ${favName}`]),
    rout: pick('t', [`${team} hit ${opp} for ${Math.max(x, y)}`, `${opp} well beaten as ${team} win ${sc}`]),
    goals: win === null ? `${m.h} and ${m.a} share ${x + y} goals` : pick('t', [`${x + y} goals as ${team} edge ${opp}`, `${team} come out on top of a ${sc} game`]),
    loss: `${loser} beaten ${sc.split('-').reverse().join('-')} by ${team}`,
    win: pick('t', [`${team} get past ${opp}`, `${team} see off ${opp} ${sc}`]),
    level: `${m.h} and ${m.a} finish ${x}-${y}`,
  }[type];
  const on = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'long' }).format(Date.parse(m.d));
  const open = {
    shock: pick('o', [`Not many saw this coming. ${team}, priced at ${price?.toFixed(2)} before kick-off, beat ${opp} ${sc} ${where} on ${on}.`, `${opp} were expected to have the better of it. Instead ${team} won ${sc}, a result you could have had at ${price?.toFixed(2)}.`]),
    stumble: `${favName} were short favourites at ${m.o?.[fav].toFixed(2)}, but ${other} left ${on}’s ${m.lg} game with a ${x}-${y} draw.`,
    rout: pick('o', [`There was no close finish here. ${team} beat ${opp} ${sc} ${where} in the ${m.lg}.`, `${opp} will not want to dwell on ${on}: ${team} won ${sc}.`]),
    goals: pick('o', [`Anyone after goals got them: ${m.h} ${x}, ${m.a} ${y}.`, `The ${m.lg} served up ${x + y} goals on ${on} as ${m.h} and ${m.a} finished ${x}-${y}.`]),
    loss: `A bad ${on} for ${loser}, who went down ${sc.split('-').reverse().join('-')} to ${team} in the ${m.lg}.`,
    win: pick('o', [`${team} did the job on ${on}, beating ${opp} ${sc} ${where}.`, `Another ${m.lg} result for ${team}: a ${sc} win over ${opp}.`]),
    level: `Neither ${m.h} nor ${m.a} could claim ${on}’s ${m.lg} meeting, which finished ${x}-${y}.`,
  }[type];
  // what each side did before this game
  const before = (t) => {
    const p = all.find((g) => g.d < m.d && (g.h === t || g.a === t));
    if (!p) return '';
    const h = p.h === t, f = p.sc[h ? 0 : 1], a = p.sc[h ? 1 : 0], v = h ? p.a : p.h;
    const k = hash(t + key) % 3;
    return f > a ? [`${t} arrived on the back of a ${f}-${a} win over ${v}.`, `Last time out, ${t} beat ${v} ${f}-${a}.`, `For ${t}, this followed a ${f}-${a} success against ${v}.`][k]
      : f < a ? [`${t} were trying to recover from a ${a}-${f} loss to ${v}.`, `${v} had beaten ${t} ${a}-${f} just before this.`, `It had not been going smoothly for ${t}, beaten ${a}-${f} by ${v} last time.`][k]
      : [`${t} had been held ${f}-${a} by ${v} beforehand.`, `A ${f}-${a} draw with ${v} was the last thing on ${t}’s record.`, `Before this, ${t} and ${v} shared a ${f}-${a} draw.`][k];
  };
  const context = [before(m.h), before(m.a)].filter(Boolean);
  if (hash('c' + key) % 2) context.reverse();
  const odd = m.o && fav !== null ? m.o[fav].toFixed(2) : null;
  const goalLine = x && y ? pick('b', ['Both keepers were beaten along the way.', 'Neither defence kept things shut.', 'There were goals at both ends.', ''])
    : x + y ? pick('n', [`${x === 0 ? m.h : m.a} drew a blank.`, `The clean sheet went to ${x === 0 ? m.a : m.h}.`, `${x === 0 ? m.h : m.a} never got off the mark.`]) : 'It stayed goalless.';
  const priceLine = !odd || type === 'shock' || type === 'stumble' ? '' : win === null ? pick('p', [`The market had leaned towards ${favName} at ${odd}.`, `${favName} had started as favourites, priced at ${odd}.`])
    : win === fav ? pick('p', [`It went the way the market expected, with ${team} at ${odd}.`, `The prices had pointed this way: ${team} were ${odd} to win.`, `${team} justified their ${odd} price.`])
    : pick('p', [`The bookmakers had ${favName} ahead at ${odd}, so this one went against them.`, `That goes against the pre-match view, which favoured ${favName} at ${odd}.`]);
  const extra = [goalLine, priceLine];
  const rank = [m.h, m.a].map((t) => ({ t, r: place(t) })).filter((v) => v.r).map((v) => `${v.t} ${v.r.pos}${['th', 'st', 'nd', 'rd'][v.r.pos % 100 > 10 && v.r.pos % 100 < 14 ? 0 : v.r.pos % 10] || 'th'} with ${v.r.pts} points from ${v.r.p} games`);
  const table = rank.length === 2 ? `The league table has ${rank.join(' and ')}. ${Math.abs(place(m.h).pts - place(m.a).pts) >= 12 ? 'That gap is what makes the detail of this scoreline worth a second look.' : 'With so little between them, results like this shape where each finishes.'}` : '';
  const main = type === 'shock' ? loser : type === 'stumble' ? favName : team, side = main === m.h ? m.a : m.h;
  const history = m.o && fav !== null ? likeThis(all.filter((g) => g.id !== m.id), m.o[fav]) : '';
  const ahead = [nextUp(main), nextUp(side)].filter(Boolean).join(' ');
  const view = [trend(all, main, m.d), trend(all, side, m.d, true)];
  const lead = [open, goalLine, priceLine].filter(Boolean).join(' ');
  const shapes = [[lead, table, view[0], view[1], history, ahead], [lead, view[0], history, view[1], table, ahead], [lead, history, table, view[0], view[1], ahead]];
  const paras = shapes[hash('s' + key) % 3].filter(Boolean);
  return { v: 4, kind: 'result', mid: m.id, slug: `${today}-${hash(key).toString(36)}`, date: today, type, team, home: m.h, away: m.a, title, paras, body: paras, big: [`${x}-${y}`, 'full time'], form: '', odds: m.o || null, league: m.lg, links: { h: m.h, a: m.a, lg: m.lg, d: day(Date.parse(m.d)) } };
}

// one trend piece a day, a different subject each time, built from weeks of results
function addTrend(S, all, today) {
  if (S.posts.some((p) => p.kind === 'trend' && p.date === today)) return;
  const recent = all.filter((g) => Date.parse(g.d) > NOW - 30 * 864e5);
  const leagues = Object.entries(recent.reduce((o, g) => ((o[g.lg] ||= []).push(g), o), {})).filter(([, l]) => l.length >= 15);
  if (leagues.length < 4) return;
  const rate = (l, test) => l.filter(test).length / l.length;
  const make = {
    goals: { title: 'Where the goals are: the leagues opening up and closing down', test: (g) => g.sc[0] + g.sc[1] > 2, word: 'games with three or more goals', use: 'For goal markets, the league matters before the teams do. A line that looks fair in one country can be poor value in another.' },
    home: { title: 'Home advantage is not equal: where hosts are really winning', test: (g) => g.sc[0] > g.sc[1], word: 'home wins', use: 'Backing a home side on reflex works better in some of these than others. Where hosts struggle, a draw no bet or double chance deserves a look.' },
    draws: { title: 'The leagues where the draw keeps turning up', test: (g) => g.sc[0] === g.sc[1], word: 'draws', use: 'A high draw rate is a warning for accumulators, because one level game ends a slip of straight wins.' },
    btts: { title: 'Both teams to score: where it lands and where it does not', test: (g) => g.sc[0] > 0 && g.sc[1] > 0, word: 'games where both sides scored', use: 'The gap between the top and bottom of this list shows why one rule for BTTS rarely works everywhere.' },
  };
  const kinds = Object.keys(make), used = S.posts.filter((p) => p.kind === 'trend').length, type = kinds[used % kinds.length], T = make[type];
  if (S.posts.some((p) => p.kind === 'trend' && p.type === type && Date.parse(p.date) > NOW - 6 * 864e5)) return;
  const list = leagues.map(([lg, l]) => ({ lg, n: l.length, c: l.filter(T.test).length, r: rate(l, T.test) })).sort((a, b) => b.r - a.r);
  const top = list.slice(0, 3), low = list.slice(-3).reverse(), games = leagues.reduce((q, [, l]) => q + l.length, 0), overall = pc(list.reduce((q, x) => q + x.c, 0), games);
  const say = (x) => `${x.lg} (${x.c} of ${x.n}, ${pc(x.c, x.n)}%)`;
  const paras = [
    `We went through ${games} finished matches from the past 30 days across ${list.length} competitions, counting ${T.word}. The overall figure was ${overall}%, but that average hides a wide spread.`,
    `At the top sits ${say(top[0])}, followed by ${say(top[1])} and ${say(top[2])}.`,
    `At the other end are ${say(low[0])}, ${say(low[1])} and ${say(low[2])}. The distance between first and last is ${pc(top[0].c, top[0].n) - pc(low[0].c, low[0].n)} points.`,
    T.use,
    'Thirty days is a short window and some of these competitions played fewer games than others, so treat the order as a current tendency. It can change within a few rounds.',
  ];
  S.posts.unshift({ v: 4, kind: 'trend', slug: `${today}-trend-${type}`, date: today, type, team: '', home: top[0].lg, away: low[0].lg, title: T.title, paras, body: paras, big: [`${pc(top[0].c, top[0].n)}%`, T.word], form: '', odds: null, league: 'Trends', links: { h: '', a: '', lg: top[0].lg, d: today } });
}
