// Match Day Notes as flowing articles: no subheadings, and the order and wording change from story to story.
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const n = (v, w) => `${v} ${w}${v === 1 ? '' : 's'}`;
const ord = (v) => v + (v % 100 > 10 && v % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][v % 10] || 'th');

export function story({ key, type, team, opp, home, when, f, past, odds, opening }) {
  const pick = (salt, list) => list[hash(salt + key) % list.length];
  // the run
  const run = type === 'unbeaten' ? pick('r', [`It has been ${f.n} league games since anyone needed to tell ${team} how defeat feels: ${n(f.w, 'win')}, ${n(f.d, 'draw')}, ${f.gf} goals scored and ${f.ga} let in.`, `${team} keep avoiding defeat. Their last ${f.n} league games brought ${n(f.w, 'win')} and ${n(f.d, 'draw')}, with ${f.gf} goals for and ${f.ga} against.`])
    : type === 'wins' ? pick('r', [`${team} have forgotten how to drop points lately, with ${f.n} league wins in a row and ${f.gf} goals along the way.`, `That is ${f.n} straight league wins for ${team}, who scored ${f.gf} and conceded ${f.ga} across them.`])
    : type === 'winless' ? pick('r', [`A win has become hard to find for ${team}. The last ${f.n} league games produced ${n(f.d, 'draw')} and ${n(f.l, 'defeat')}.`, `${team} have now gone ${f.n} league games without winning, drawing ${f.d} and losing ${f.l}.`])
    : opening;
  const last = f.last ? `${f.last.r === 'W' ? 'The latest was' : 'Most recently came'} a ${f.last.f}-${f.last.a} ${f.last.r === 'W' ? 'win' : f.last.r === 'L' ? 'defeat' : 'draw'} ${f.last.home ? 'at home to' : 'away to'} ${f.last.opp}.` : '';
  const table = f.pos && f.oppPos ? pick('t', [`They go into this one ${ord(f.pos)} in the ${f.league}, while ${opp} are ${ord(f.oppPos)}.`, `The table puts ${team} ${ord(f.pos)} and ${opp} ${ord(f.oppPos)} in the ${f.league}.`]) : '';
  const match = home ? pick('m', [`${opp} are the visitors on ${when} (WAT).`, `Next through the door are ${opp}, on ${when} (WAT).`, `${team} get the chance to add to it at home to ${opp} on ${when} (WAT).`])
    : pick('m', [`The next stop is ${opp}, on ${when} (WAT).`, `${team} take that record to ${opp} on ${when} (WAT).`, `${opp} wait for them on ${when} (WAT).`]);
  let form = '';
  if (f.oppLast?.length === 5) { const c = (r) => [...f.oppLast].filter((x) => x === r).length; form = `${opp} have ${n(c('W'), 'win')}, ${n(c('D'), 'draw')} and ${n(c('L'), 'defeat')} from their last five in the league.`; }
  const history = past ? pick('h', [`History is worth a glance too: across ${past.n} meetings on our record since ${past.since}, ${team} won ${past.w}, drew ${past.d} and lost ${past.l}.`, `These two have met ${past.n} times in our records since ${past.since}, with ${n(past.w, 'win')} for ${team}, ${n(past.d, 'draw')} and ${n(past.l, 'defeat')}.`]) : '';
  const price = odds ? pick('p', [`The market rates ${team} at about ${odds.pc}% to win, at odds of ${odds.price}. That is an estimate, not a promise.`, `At ${odds.price}, bookmakers give ${team} roughly a ${odds.pc}% chance once their margin is taken out, which still leaves room for another result.`]) : '';
  const shapes = [[[run, last], [match, table, form], [history, price]], [[match, run], [last, table], [form, history, price]], [[last, run, table], [match, form, history], [price]]];
  return pick('shape', last ? shapes : shapes.slice(0, 2)).map((p) => p.filter(Boolean).join(' ')).filter(Boolean);
}

// The two articles published before this change, rewritten by hand from their own figures.
export const EARLIER = {
  '2026-12-27|FC Porto': [
    'Fifteen league games into the season, nobody has beaten FC Porto. Fourteen wins and one draw have brought them 43 points from a possible 45, with 38 goals scored and 12 conceded. The latest of those wins was a lively one, 4-3 away at FC Famalicão.',
    'Now they come home, where they have been perfect: seven league games, seven wins. CD Nacional visit on Monday at 21:45 (WAT) from 11th place with 17 points, and they are no pushovers on recent form, with three wins, a draw and a defeat from their last five.',
    'The older meetings lean heavily towards Porto, who have won five of the last six on our record since 2020 and lost the other. Bookmakers agree, pricing them at 1.09, roughly an 86% chance once the margin is removed. That still leaves a little room for Nacional to spoil the evening.',
  ],
  '2026-12-26|Arsenal': [
    'Arsenal have built their place at the top of the Premier League on not losing. The last 11 league games brought seven wins and four draws, 20 goals scored and 10 conceded, and the latest was a 3-2 win at home to Manchester United.',
    'On Sunday at 20:00 (WAT) they take that run to Crystal Palace, who sit 19th with 12 points and have won only one of their last five. Away from home Arsenal have four wins, three draws and one defeat this season.',
    'Palace have found this fixture difficult, with Arsenal winning seven and drawing one of the last eight meetings on our record since 2022. The price of 1.38 puts an away win at about 68%, so a draw or a surprise is far from impossible.',
  ],
};
