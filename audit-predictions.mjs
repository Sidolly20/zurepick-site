// Plain-language accountability summary for the track-record page, from history.json (every settled pick, wins and losses).
// History row: { d, p: { market: [selectionIndex, chance, odds, won(1/0)] } }
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

export function renderAccountability(H, _matches, from, to) {
  const rows = Object.values(H || {}).filter((r) => r && r.d >= from && r.d <= to && r.p);
  let picks = 0, won = 0, oddsSum = 0, oddsN = 0, high = 0, highWon = 0;
  for (const r of rows) {
    for (const v of Object.values(r.p)) {
      if (!Array.isArray(v)) continue;
      picks++; won += v[3] ? 1 : 0;
      if (typeof v[2] === 'number' && v[2] > 1) { oddsSum += v[2]; oddsN++; }
      if (v[1] >= 70) { high++; highWon += v[3] ? 1 : 0; }
    }
  }
  if (picks < 20) return '';
  const avg = oddsN ? (oddsSum / oddsN).toFixed(2) : null;
  return `<div class="prose"><h2>Our record at a glance</h2><p>Between ${from} and ${to} we settled <b>${picks}</b> picks across <b>${rows.length}</b> matches. <b>${won}</b> won (<b>${pct(won, picks)}%</b>) and ${picks - won} lost${avg ? `, at an average listed price of ${avg}` : ''}. Every pick is counted, including the losses.</p>${high >= 10 ? `<p>Picks we rated 70% or higher won ${highWon} of ${high} (${pct(highWon, high)}%). A rating is a probability, not a promise, so some of these will always lose.</p>` : ''}<p class="mut">Hit rate alone does not show profit. A pick at odds of 1.20 needs to win about 83 times in 100 just to break even.</p></div>`;
}
