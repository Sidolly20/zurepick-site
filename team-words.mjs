// Writing for team pages. Every sentence comes from the club's own numbers, so two clubs only read alike when their seasons do.
const hash = (s) => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
export const choose = (team, salt, list) => list[hash(salt + '|' + team) % list.length];
const s = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const nth = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10 > 3 ? 0 : n % 10] || 'th');

// The opening: what stands out about this club, then its latest result.
export function teamIntro({ team, r, size, league, last }) {
  const gf = r.gf / r.p, ga = r.ga / r.p, at = `${nth(r.pos)} with ${s(r.pts, 'point')} from ${s(r.p, 'game')}`;
  const pick = (salt, list) => choose(team, salt, list);
  let a;
  if (r.pos === 1) a = pick('top', [`${team} lead the ${league}, with ${s(r.pts, 'point')} from ${s(r.p, 'game')}.`, `Everyone in the ${league} is chasing ${team}: ${r.pts} points from ${s(r.p, 'game')}.`, `First place in the ${league} belongs to ${team} for now, on ${s(r.pts, 'point')}.`]);
  else if (r.l === 0 && r.p >= 5) a = pick('unb', [`Nobody has beaten ${team} in the ${league} yet. They are ${at}.`, `${s(r.p, 'game')}, no defeats: ${team} are ${nth(r.pos)} in the ${league}.`]);
  else if (r.w === 0 && r.p >= 4) a = pick('now', [`${team} are still waiting for a first ${league} win. They are ${at}.`, `No wins yet for ${team}, who are ${nth(r.pos)} in the ${league}.`]);
  else if (r.pos > size - 3) a = pick('low', [`${team} have a fight on their hands: ${at} in the ${league}.`, `It has been a hard ${league} season for ${team}, who are ${at}.`, `${team} need points soon. They are ${nth(r.pos)} of ${size} in the ${league}.`]);
  else if (r.pos <= 4) a = pick('high', [`${team} are very much in the race, ${at} in the ${league}.`, `The top of the ${league} has room for ${team}: ${nth(r.pos)}, ${s(r.pts, 'point')}.`, `${team} have made a strong ${league} start and are ${nth(r.pos)}.`]);
  else if (gf >= 1.9) a = pick('att', [`${team} are fun to watch: ${r.gf} ${league} goals in ${s(r.p, 'game')}, and they are ${nth(r.pos)}.`, `Goals are ${team}’s thing. They have ${r.gf} in ${s(r.p, 'game')} and sit ${nth(r.pos)} in the ${league}.`]);
  else if (ga >= 1.8) a = pick('leak', [`Defending is the worry for ${team}, with ${r.ga} goals let in over ${s(r.p, 'game')}. They are ${nth(r.pos)} in the ${league}.`, `${team} have conceded ${r.ga} in ${s(r.p, 'game')}, which explains a lot about being ${nth(r.pos)} in the ${league}.`]);
  else if (ga <= 0.9) a = pick('def', [`${team} are hard to score against: only ${r.ga} conceded in ${s(r.p, 'game')}. They are ${nth(r.pos)} in the ${league}.`, `A tight defence keeps ${team} ${nth(r.pos)} in the ${league}, with ${r.ga} goals against.`]);
  else if (r.d / r.p >= 0.35) a = pick('draw', [`${team} draw a lot, ${r.d} times in ${s(r.p, 'game')}, and are ${nth(r.pos)} in the ${league}.`, `The draw keeps finding ${team}: ${r.d} already, leaving them ${nth(r.pos)} in the ${league}.`]);
  else if (r.w > r.l) a = pick('good', [`More wins than defeats so far for ${team}: ${r.w} against ${r.l}, good for ${nth(r.pos)} in the ${league}.`, `${team} are doing steady work in the ${league}, ${at}.`, `${team} have ${s(r.w, 'win')} from ${s(r.p, 'game')} and are ${nth(r.pos)} in the ${league}.`]);
  else a = pick('mid', [`${team} have been up and down: ${s(r.w, 'win')}, ${s(r.d, 'draw')}, ${s(r.l, 'defeat')}, and ${nth(r.pos)} in the ${league}.`, `It is still an open season for ${team}, ${at} in the ${league}.`, `${team} are looking for a steady run. For now they are ${nth(r.pos)} in the ${league}.`]);
  let b = '';
  if (last) {
    const sc = `${last.g}–${last.c}`, o = last.opp;
    b = last.r === 'W' ? pick('lw', [`Last time out they beat ${o} ${sc}.`, `They come off a ${sc} win over ${o}.`, `Their latest game was a ${sc} win against ${o}.`])
      : last.r === 'L' ? pick('ll', [`Their latest game was a ${sc} defeat to ${o}.`, `They are coming off a ${sc} loss against ${o}.`, `${o} beat them ${sc} last time.`])
      : pick('ld', [`Last time out it finished ${sc} against ${o}.`, `They drew ${sc} with ${o} in their latest game.`]);
  }
  return `${a} ${b}`.trim();
}

export const heading = (team, key) => choose(team, key, {
  next: ['Next matches', `${team} fixtures`, 'Coming up', `When ${team} play next`],
  season: ['Season record', 'The season so far', `${team} in numbers`, 'League record'],
  form: ['Recent form we’ve tracked', 'Latest results', `How ${team} have been playing`, 'Form guide'],
  results: ['Results we’ve tracked', 'Game by game', `${team} results`, 'Recent scorelines'],
  split: ['Home and away', `${team} at home and on the road`, 'Does the venue matter?'],
  goals: ['Goals and betting angles', `Do ${team} games have goals?`, 'What the goals say', 'For goals markets'],
}[key]);

export const sampleNote = (team) => choose(team, 'note', [
  'These are only the games we have results for, so treat the figures as a guide.',
  `This is not every match ${team} have played, just the ones we hold.`,
  'A short run can mislead. Check the line-ups and the price too.',
  'Past scores do not decide the next one.',
]);
