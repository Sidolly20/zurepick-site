// Guides hub: every guide and calculator, grouped by what the reader is trying to do.
const GROUPS = [
  ['Start here: reading the numbers', 'If you are new to betting, begin with odds and probability. Everything else builds on converting a price into a chance and knowing what the bookmaker keeps.', ['how-to-read-football-odds', 'how-to-read-football-form', 'what-is-expected-goals-xg', 'how-accurate-are-football-predictions']],
  ['Markets explained', 'Each market asks a different question about the same game. These guides show what each one pays on, where it trips people up, and which matches suit it.', ['what-is-double-chance-bet', 'what-is-draw-no-bet', 'what-is-btts-gg-bet', 'over-under-goals-betting-explained', 'over-2-5-goals-vs-btts', 'over-3-5-goals-explained', 'what-is-a-correct-score-bet', 'what-is-half-time-full-time-bet']],
  ['Accumulators and slips', 'Combining picks multiplies the odds and the chance of losing. Learn how the maths works before building a slip.', ['how-accumulator-bets-work', 'single-bet-vs-accumulator', 'what-is-a-banker-bet', 'how-to-add-our-slip-to-your-betting-app']],
  ['Staking, value and staying safe', 'Choosing the pick is half the job. Staking and spotting real value decide whether a run of results hurts, and scams prey on people who skip this part.', ['betting-bankroll-and-staking', 'value-betting-explained', 'are-sure-odds-real', 'fixed-matches-and-sure-odds-scams']],
];
const TOOL_GROUP = ['Calculators', 'Work the numbers yourself, with no sign-up.'];

export function guidesHub({ GUIDES, MORE, TOOLS }) {
  const all = Object.fromEntries([...GUIDES, ...MORE].map((g) => [g.slug, g]));
  const used = new Set();
  const card = (g) => `<a href="${g.slug}.html">${g.h}<small>${g.blurb || ''}</small></a>`;
  const groups = GROUPS.map(([h, intro, slugs]) => {
    const gs = slugs.map((s) => all[s]).filter(Boolean); gs.forEach((g) => used.add(g.slug));
    return gs.length ? `<div class="prose"><h2>${h}</h2><p>${intro}</p></div><div class="grid">${gs.map(card).join('')}</div>` : '';
  }).join('');
  const rest = Object.values(all).filter((g) => !used.has(g.slug));
  const tools = (TOOLS || []).filter((t) => t.slug);
  return `${groups}${rest.length ? `<div class="prose"><h2>More guides</h2></div><div class="grid">${rest.map(card).join('')}</div>` : ''}${tools.length ? `<div class="prose"><h2>${TOOL_GROUP[0]}</h2><p>${TOOL_GROUP[1]}</p></div><div class="grid">${tools.map((t) => `<a href="${t.slug}.html">${t.h || t.title}<small>${t.blurb || ''}</small></a>`).join('')}</div>` : ''}<div class="prose"><h2>See the guides in action</h2><p>Every concept here is used on the match pages. The <a href="notebook.html">Notebook</a> shows worked examples from real picks, the <a href="track-record.html">track record</a> shows how those picks have done, and <a href="how-it-works.html">how it works</a> explains where the data comes from.</p></div>`;
}
