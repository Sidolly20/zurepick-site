// Stories from finished games: shocks, heavy defeats, goal feasts, stumbles and big-club results.
// Only the scores, prices and earlier results in data/ are used. Nothing about the play is invented.
import fs from 'node:fs';
const TZ = 'Africa/Lagos', NOW = Date.now(), PER_DAY = 4;
const day = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(t);
const read = (d) => { try { return JSON.parse(fs.readFileSync(`data/${d}.json`, 'utf8')).matches; } catch { return []; } };
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const BIG = /^(Manchester (United|City)|Liverpool|Arsenal|Chelsea|Tottenham|FC Barcelona|Barcelona|Real Madrid|Atl[eé]tico Madrid|Bayern|FC Bayern|Borussia Dortmund|Juventus|Inter\b|AC Milan|Napoli|Paris Saint|FC Porto|Benfica|SL Benfica|Sporting CP|Ajax|Celtic|Rangers|Galatasaray|Al Ahly)/;
const done = (m) => ['FT', 'AET', 'PEN'].includes(m.st) && Array.isArray(m.sc) && !/women|u\d\d|youth/i.test(m.lg);

export function addResults(S) {
  const days = Array.from({ length: 40 }, (_, i) => day(NOW - i * 864e5));
  const all = days.flatMap(read).filter(done).sort((a, b) => b.d.localeCompare(a.d));
  const today = days[0], have = new Set(S.posts.map((p) => p.mid).filter(Boolean));
  let room = PER_DAY - S.posts.filter((p) => p.kind === 'result' && p.date === today).length;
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
  const paras = (hash('s' + key) % 2 ? [open, context.join(' '), extra.join(' ')] : [open + ' ' + extra[0], context.join(' '), extra[1]]).filter(Boolean);
  return { v: 3, kind: 'result', mid: m.id, slug: `${today}-${hash(key).toString(36)}`, date: today, type, team, home: m.h, away: m.a, title, paras, body: paras, big: [`${x}-${y}`, 'full time'], form: '', odds: m.o || null, league: m.lg, links: { h: m.h, a: m.a, lg: m.lg, d: day(Date.parse(m.d)) } };
}
