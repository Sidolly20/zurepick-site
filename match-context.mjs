// "How this call was made" + responsible-gambling block. Every sentence depends on which data this match actually has.
import { esc } from './render.js';
const valid = (od) => Array.isArray(od) && od.length > 2 && od.every((x) => x > 1);

export function renderMatchContext(c) {
  const { m, L, hr, ar, H, formH = [], formA = [], tableNote, state } = c, M = c.M || {};
  const P = [];
  if (valid(m.o)) {
    const book = m.o.reduce((s, x) => s + 1 / x, 0);
    P.push(`We start from the bookmaker prices. Added up, the three 1X2 prices come to ${(book * 100).toFixed(1)}%, so the book keeps a margin of about ${((book - 1) * 100).toFixed(1)}%. Removing it gives ${M.ph}% ${esc(m.h)}, ${M.pd}% draw and ${M.pa}% ${esc(m.a)}.`);
  }
  P.push(hr && ar ? `Table positions come from the ${esc(L.name)} table. ${esc(tableNote || '')}` : `We do not have a usable ${esc(L.name)} table for this game, so no position or points claims are made.`);
  const nf = Math.min(formH.length, formA.length);
  P.push(nf >= 3 ? `Form uses the last ${nf >= 5 ? 'five' : nf} finished games we hold for each side.` : 'There are fewer than three recent games on record for at least one side, so form carries little weight here.');
  P.push(H && H.n >= 3 ? `Head-to-head uses ${H.n} earlier meetings from football-data.org.` : H ? `We hold only ${H.n} earlier meeting${H.n == 1 ? '' : 's'}, too few to lean on.` : 'We hold no earlier meetings between these two.');
  const guides = [];
  if (M.bt != null) guides.push('<a href="what-is-btts-gg-bet.html">both teams to score</a>');
  if (M.o25 != null) guides.push('<a href="over-under-goals-betting-explained.html">over/under goals</a>');
  guides.push('<a href="how-to-read-football-odds.html">reading the odds</a>', '<a href="bookmaker-margin-overround-explained.html">the bookmaker margin</a>');
  return `<section class="mx-card ctx" id="method"><h2>How this ${state == 'post' ? 'call was' : 'pick is'} made, and its limits</h2>${P.map((x) => `<p>${x}</p>`).join('')}<p>Team news is not in our data: injuries, suspensions and confirmed lineups are missing, and any of them can move a price. Check them before kick-off.</p><p>Background: ${guides.join(', ')}.</p><p class="ctx-rg"><b>Play responsibly.</b> Predictions are probabilities, not guarantees, and 18+ only. Never stake money you cannot afford to lose. See <a href="responsible-gambling.html">responsible gambling</a>.</p></section>`;
}
