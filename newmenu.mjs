// One sectioned menu with an icon on every item, used by the header and the phone "More" button.
const OWN = { 'midweek-predictions.html': 'cal', 'late-night-games.html': 'moon', 'football-winning-streaks.html': 'star', 'team-scoring-streaks.html': 'ball', 'corners-predictions.html': 'flag' };
const P = { moon: 'M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z', flag: 'M6 21V4M6 5h11l-3 4 3 4H6', ball: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 5 4 3-1.5 4.500h-5L8 11z', cal: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5', slip: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', star: 'M12 3l2.700 6 6.300.600-4.700 4.200 1.400 6.200L12 16.800 6.300 20l1.400-6.200L3 9.600 9.300 9z', calc: 'M5 3h14v18H5zM8 7h8M8 12h1M12 12h1M16 12h0M8 16h1M12 16h1M16 16h0', book: 'M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14', news: 'M3 5h15v14H3zM18 9h3v10h-3M6 9h9M6 13h9M6 16h5', chart: 'M4 20V4M4 20h16M8 17v-5M12 17V8M16 17v-8', info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7v1', live: 'M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM7 7a7 7 0 0 0 0 10M17 7a7 7 0 0 1 0 10' };
const icon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k]}"/></svg>`;
// short text badge for slips and markets
const chip = (h) => { let x;
  if ((x = h.match(/^(\d+)-odds/))) return '×' + x[1];
  if ((x = h.match(/(over|under)-(\d)-(\d)/))) return (x[1] === 'over' ? 'O' : 'U') + x[2] + '.' + x[3];
  const t = [[/not-to-score|btts-no/, 'NG'], [/btts|both-teams/, 'GG'], [/^1x2/, '1X2'], [/^12-|12-double/, '12'], [/^1x-/, '1X'], [/^x2-/, 'X2'], [/double-chance/, 'DC'], [/^home-win/, '1'], [/^away-win/, '2'], [/^draw/, 'X'], [/^single/, '1×']].find(([re]) => re.test(h));
  return t ? t[1] : ''; };
const pick = (h) => [[/live/, 'live'], [/tomorrow|weekend|yesterday|today\.|^index|archive/, 'cal'], [/pick-of|strongest|safest|jackpot/, 'star'], [/calculator|converter|remover|tools/, 'calc'], [/guide|glossary|how-|explained|vs-|real/, 'book'], [/notes|notebook|review/, 'news'], [/record|past|assistant/, 'chart'], [/african/, 'ball']].find(([re]) => re.test(h))?.[1] || 'info';
const SEC = { Predictions: 'ball', 'Odds & tools': 'calc', 'Guides & results': 'book', Markets: 'chart', About: 'info' };
const item = ([h, x]) => `<a href="${h}"${h.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}><i>${OWN[h] ? icon(OWN[h]) : chip(h) || (/-predictions\.html$/.test(h) && !pick(h).match(/cal|star|live/) ? x.replace(/[^A-Za-z0-9 ]/g, '').split(' ').map((w) => w[0]).join('').slice(0, 3).toUpperCase() : icon(pick(h)))}</i>${x.replace(/ (Predictions|accumulator)$/, '')}</a>`;
const menu = (FOOT, html) => {
  const seen = new Set();
  const list = (l) => l.filter(([h]) => !seen.has(h) && seen.add(h));
  const acca = list(FOOT.flatMap((g) => g[1]).filter(([h]) => /^(\d+-odds|single-shot)/.test(h)));
  const order = ['Predictions', 'Markets', 'Odds & tools', 'Guides & results', 'About'];
  const groups = order.map((n) => FOOT.find((g) => g[0] === n)).filter(Boolean).map(([t, l]) => [t, list(l)]);
  groups.splice(1, 0, ['Accumulators', acca]);
  groups.at(-1)[1].push(['https://t.me/Aiam_B', 'Message us'], ['https://wa.me/2347026294759?text=Hi%20ZurePick', 'WhatsApp']);
  // leagues live only in the footer HTML, so read them from there
  const foot = html.split('<footer')[1] || '';
  const lg = list([...foot.matchAll(/<a href="([a-z0-9-]+-predictions\.html)"[^>]*>([^<]+)<\/a>/g)].map((x) => [x[1], x[2]]));
  if (lg.length) groups.splice(3, 0, ['Leagues', [['leagues.html', 'All leagues'], ['teams.html', 'Teams'], ...lg]]);
  return groups.map(([t, l], i) => `<details${i < 3 ? ' open' : ''}><summary>${icon(t === 'Accumulators' ? 'slip' : SEC[t] || 'ball')}<b>${t === 'Markets' ? 'Categories' : t}</b><small>${l.length}</small></summary><div>${l.map(item).join('')}</div></details>`).join('');
};
export const addMenu = (html, FOOT) => html
  .replace(/(<details class="mm">[\s\S]*?<\/summary>)<nav>[\s\S]*?<\/nav>/, (all, start) => `${start}<nav class="zm">${menu(FOOT, html)}</nav>`)
  .replace(/onclick="event\.stopPropagation\(\);var m=document\.querySelector\('header \.mm'\);m\.open=!m\.open"/, `onclick="var d=document.getElementById('zs');if(!d){d=document.createElement('dialog');d.id='zs';d.innerHTML='<button type=button>Close ✕</button>'+document.querySelector('header .mm nav').outerHTML;d.firstChild.onclick=function(){d.close()};document.body.appendChild(d)}d.showModal()"`);
