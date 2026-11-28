// ZurePick page text for the home, tomorrow, weekend, 2 odds, 3 odds and safest tips pages.
// To change wording on these six pages, edit the words here. Words inside ${ } fill in by themselves.
const a = (href, text) => `<a href="${href}">${text}</a>`;
const sec = (h, ...parts) => `<h2>${h}</h2>${parts.map((p) => `<p>${p}</p>`).join('')}`;
const list = (items, tag = 'ul') => `<${tag} class="mk">${items.map((i) => `<li>${i}</li>`).join('')}</${tag}>`;
const prose = (html) => `<div class="prose">${html}</div>`;

// "Sat, 28 Nov 2026" -> "Sat 28 Nov"
export const shortDay = (s) => s.replace(',', '').replace(/ 20\d\d$/, '');
// ["Sat, 28 Nov 2026", "Sun, 29 Nov 2026"] -> "28–29 Nov"
export const weekendSpan = (days) => {
  const p = days.map((s) => shortDay(s).split(' ').slice(1));
  if (p.length < 2) return p[0].join(' ');
  return p[0][1] === p[1][1] ? `${p[0][0]}–${p[1][0]} ${p[0][1]}` : `${p[0].join(' ')} – ${p[1].join(' ')}`;
};

export const SAFER = prose(`<p><b>18+ only.</b> Betting can cost you money, and no tip is certain. Set a limit and never chase losses. Free help: in Nigeria, <a href="https://gamblealert.org/contact/" rel="noopener">Gamble Alert</a> on <a href="tel:+2347058890073">+234 705 889 0073</a>. In the UK, the <a href="https://www.gamcare.org.uk/get-support/talk-to-us-now/" rel="noopener">National Gambling Helpline</a> on <a href="tel:08088020133">0808 8020 133</a>, open 24 hours. ${a('responsible-gambling.html', 'More on responsible gambling')}.</p>`);

export function homeCopy({ day, banker, r60, r70 }) {
  // The accuracy answer only says what the last 30 days of results support.
  const acc = r70.n >= 20
    ? `${r60.n >= 20 && r70.r > r60.r ? 'The stronger the rating, the better the pick has tended to do. ' : ''}Over the last 30 days, match results rated 70–79% came in ${r70.r}% of the time. Football still springs surprises.`
    : 'Every rating is a chance, never a promise. See the track record for how each level has done.';
  return {
    copy: true,
    title: `Football Predictions Today: Free Tips, ${day}`,
    desc: 'Football predictions today from ZurePick: match tips, 2 and 3 odds slips and our banker of the day. Free. Pick your games before kick-off.',
    h1: 'Football predictions <em>today</em>',
    lead: 'Match day starts here. Our strongest calls, one banker we stand behind, and slips ready before kick-off. Pick your games and play with a plan.',
    body: prose(
      sec('How we call a game', `We don’t tip everything. A match has to show a clear edge before it earns a place on our card, and the close ones are left alone. Each tip carries its odds and win chance, so you know how strong we rate it. ${a('how-it-works.html', 'See how it works')}.`)
      + sec('The banker', 'One game. One call. The banker is the pick we put our name on each day, chosen from home, draw and away.',
        `${banker.n ? `<b>${banker.w} winners from the last ${banker.n} settled bankers.</b> ` : ''}${a('pick-of-the-day.html', 'See every banker')} or the ${a('track-record.html', 'full track record')}.`)
      + '<h2>Choose your kind of tip</h2>' + list([
        `Planning ahead: ${a('football-predictions-tomorrow.html', 'predictions tomorrow')} or ${a('football-predictions-weekend.html', 'this weekend')}`,
        `Higher-chance singles: ${a('safest-football-tips-today.html', 'safest football tips')}`,
        `Accas: ${a('2-odds-predictions.html', '2 odds')}, ${a('3-odds-predictions.html', '3 odds')} or ${a('5-odds-predictions.html', '5 odds')}`,
        `Goals: ${a('over-2-5-goals-predictions.html', 'over 2.5')} or ${a('btts-predictions.html', 'BTTS (GG)')}`,
        `Local games: ${a('npfl-predictions.html', 'Nigeria Premier Football League')}`])),
    faq: [
      ['Are football predictions accurate?', acc],
      ['Which football prediction site is most accurate?', 'Judge any site by its record, ours included. Look at the picks, the odds and how often they land.'],
      ['Are ZurePick tips free?', 'Yes. Picks, slips, tools and guides are free, with no account.'],
      ['Where do the picks come from?', 'We read the betting market and team records, then keep the games that show a clear edge.'],
      ['Why do some games have no tip?', 'We would rather leave a game than force a call on it.'],
    ],
  };
}

export function tomorrowCopy({ day, longDay }) {
  return {
    copy: true,
    title: `Football Predictions Tomorrow, ${day}: Free Tips`,
    desc: 'Football predictions tomorrow, ready tonight. Get early match tips and odds, shape your acca and stay ahead of kick-off. Free on ZurePick.',
    h1: 'Football predictions <em>tomorrow</em>',
    lead: `Get ahead of ${longDay}. Our early calls are in, so study the card tonight, shortlist your games and return before kick-off for the final prices.`,
    body: prose(
      sec('Check again before kick-off', 'Odds move overnight. An injury, a rested striker or heavy betting can change a price by morning. If your game’s chance drops below our bar, the tip can disappear.', 'Before you stake:')
      + list(['Look at the price again on your own betting app.', 'Check the confirmed line-ups if they are out.', 'Check the kick-off time. Ours are in WAT.', 'Keep your acca short. Three 70% picks all win only about 34% of the time.'])
      + sec('Slips built from tomorrow’s games', `Tomorrow’s ${a('2-odds-predictions.html', '2 odds slip')}, ${a('3-odds-predictions.html', '3 odds slip')} and ${a('5-odds-predictions.html', '5 odds slip')} use only tomorrow’s fixtures. Want today instead? Go to ${a('index.html', 'today’s predictions')}. For both weekend days, see ${a('football-predictions-weekend.html', 'weekend predictions')}.`)),
    faq: [
      ['When are football predictions for tomorrow ready?', 'The first ones appear as soon as prices are published. The page is rebuilt through the day.'],
      ['Can tomorrow’s tips change?', 'Yes. They follow the latest odds, so check again on match day.'],
      ['Why are some games missing odds?', 'Some leagues get prices late. A game with no usable data is listed without a tip.'],
      ['What time zone are the kick-offs?', 'West Africa Time (UTC+1). In winter, UK time is one hour behind. In summer, it is the same.'],
    ],
  };
}

export function oddsCopy(N, { day }) {
  if (N === 2) return {
    copy: true,
    title: `2 Odds Predictions Today, ${day}: Free Slip`,
    desc: '2 odds predictions today: a tight, ready-made slip from the day’s strongest picks, plus tomorrow’s. Free on ZurePick, no sign-up.',
    h1: '2 odds predictions <em>today</em>',
    lead: 'Keep it tight. Our 2 odds slip brings the day’s stronger picks together on one ticket, with tomorrow’s lined up behind it.',
    eyebrow: 'Free 2 odds slip',
    text: sec('How we put the 2 odds slip together', 'We start with the strongest games still to kick off, one pick per match, and build towards 2.00 or more. On a thin day we widen the net, and a slip that falls short is marked “Best available”. The number of games changes with the card, and the combined chance sits on the slip.')
      + sec('Be careful with a 2 odds rollover', 'A rollover stakes the whole return on the next day’s slip. At exactly 2.00, a stake of ₦500 becomes ₦16,000 after five straight wins. If each slip has a 45% chance, five in a row happens less than 2 times in 100. One loss takes everything.',
        `More: ${a('how-accumulator-bets-work.html', 'how accumulators work')}, ${a('betting-bankroll-and-staking.html', 'staking and bankroll')}, or compare the ${a('3-odds-predictions.html', '3 odds slip')} and the ${a('safest-football-tips-today.html', 'safest tips')}.`),
    faq: [
      ['Is there a sure 2 odds today?', 'No. A 2.00 price means a loss is a very normal result.'],
      ['How many games are in the slip?', 'It depends on the day’s prices. The slip shows the count above the total odds.'],
      ['Why is the combined chance so much lower than each pick?', 'Every leg must win. Two 70% picks both win about 49% of the time, and each extra leg lowers the figure.'],
      ['Can I place this slip on SportyBet, Bet9ja or 1xBet?', 'Add the same games and picks yourself in your betting app. Odds differ, so check the total before you confirm.'],
    ],
    extra: `<p>Step by step: ${a('how-to-add-our-slip-to-your-betting-app.html', 'how to add our slip to your betting app')}.</p>`,
  };
  return {
    copy: true,
    title: `3 Odds Predictions Today, ${day}: Free Acca`,
    desc: '3 odds predictions today: more return, picked with discipline. Get the ready-made acca for today and tomorrow, free on ZurePick.',
    h1: '3 odds predictions <em>today</em>',
    lead: 'Step it up. The 3 odds acca chases a bigger return without turning your ticket into a long shot list. Today’s slip is ready, and tomorrow’s is too.',
    eyebrow: 'Free 3 odds acca',
    text: sec('How we build the 3 odds acca', 'Every slip sticks to one day’s games, one pick per match. We begin with the strongest and widen the net only when the card is thin. A slip that cannot reach 3.00 is marked “Best available”.')
      + sec('Read the combined chance first', 'Three picks at 70% each all win about 34% of the time. That is roughly one in three. If you chase a 3 odds rollover at a 30% daily chance, three straight wins happen less than 3 times in 100.',
        `Prefer a shorter price? Use the ${a('2-odds-predictions.html', '2 odds slip')}. The ${a('5-odds-predictions.html', '5 odds slip')} goes the other way. Work out your own total with the ${a('accumulator-calculator.html', 'accumulator calculator')}, and set a stake with the ${a('stake-size-calculator.html', 'stake size calculator')}.`),
    faq: [
      ['Is there a sure 3 odds banker today?', 'No. A banker is one pick, and a 3 odds slip is usually several. Any one leg can lose the whole slip.'],
      ['What does 3 odds pay?', 'At exactly 3.00, a ₦1,000 stake returns ₦3,000, including your stake. Bonuses and deductions depend on your bookmaker.'],
      ['Can I remove a game from the slip?', 'Yes, in your own betting app. The total odds will fall and the combined chance will usually rise.'],
      ['Why did the slip change since this morning?', 'Odds moved or games kicked off. We only pick from games that have not started.'],
    ],
    extra: '',
  };
}

export function safeCopy({ day }) {
  return {
    copy: true,
    title: `Safest Football Tips Today, ${day} (75%+)`,
    desc: 'Safest football tips today: our shortlist of the strongest favourites and goal picks, every one rated 75% or higher. Free on ZurePick.',
    h1: 'Safest football tips <em>today</em>',
    eyebrow: 'Rated 75% and above',
    lead: 'This is our top shelf. Only picks rated 75% and above make the list for today and tomorrow, with the strongest first.',
    text: sec('What makes the shortlist', 'A pick needs a 75% rating and odds of at least 1.15. We take match results and goal markets, one pick per game, and leave double chance out. If only a few games qualify, you get only a few. We never pad the list.')
      + sec('What 75% really means', 'A 75% pick loses about one time in four. Put four of them in one acca and all four win only about 32% of the time.', 'Short odds also need a high win rate. At 1.30 you must win about 77 times in 100 just to break even.',
        `For one daily choice, see the ${a('pick-of-the-day.html', 'banker of the day')} and its record. To combine picks, open the ${a('2-odds-predictions.html', '2 odds')} or ${a('3-odds-predictions.html', '3 odds')} slip. Seen a “fixed match” offer? Read ${a('fixed-matches-and-sure-odds-scams.html', 'how those scams work')}.`),
    faq: [
      ['Do you offer sure wins?', 'No. Nobody can know a result before it happens, and we won’t sell you that idea.'],
      ['Is the safest tip also the best value?', 'Not always. A very likely result can still be priced too low to be worth backing.'],
      ['What is the difference between a safe tip and the banker?', 'This list needs a 75% rating. The banker is a single match result pick chosen with a minimum price, so its chance is often lower.'],
      ['Where can I check past results?', 'The track record page shows hit rates by market and by chance band.'],
    ],
    extra: `<p>Want to dig deeper? Read about ${a('value-betting-explained.html', 'value betting')}.</p>`,
  };
}

export function weekendCopy({ span }) {
  return {
    copy: true,
    title: `Football Predictions This Weekend, ${span}`,
    desc: 'Football predictions this weekend: Saturday and Sunday match tips, odds and kick-off times in one place. Plan your weekend with ZurePick.',
    h1: 'Football predictions <em>this weekend</em>',
    lead: `The big card is here. Our match result calls for ${span}, set out by day, so you can choose early and enjoy the football.`,
    eyebrow: span,
    text: sec('How to use a busy weekend card', 'More games does not mean more good bets. Start with the highest chances, then drop any game you know nothing about. Prices for some matches arrive late, so look again before kick-off.', 'Weekend cups and smaller leagues can have thin data. Check team news there before you trust a short price.')
      + sec('Weekend accas', 'A long acca is the easiest weekend mistake. Five legs at about 1.38 make odds near 5.00. If each leg is 72%, all five win about one time in five.',
        `Slips are built one day at a time: ${a('2-odds-predictions.html', '2 odds')}, ${a('3-odds-predictions.html', '3 odds')} and ${a('5-odds-predictions.html', '5 odds')}. For longer tickets, see ${a('jackpot-predictions.html', 'jackpot predictions')} and ${a('how-to-avoid-losing-accumulators.html', 'how to avoid losing accas')}. Only need Sunday’s games on Saturday night? Open ${a('football-predictions-tomorrow.html', 'predictions tomorrow')}.`),
    faq: [
      ['Does this page include Friday night games?', 'No. It covers Saturday and Sunday. Check today’s predictions on Friday.'],
      ['Why is there no tip on a big match?', 'Big matches are often close. If no match result reaches our bar, we do not force a tip.'],
      ['Do you post weekend results?', 'Yes. The weekly review and results archive show wins and losses.'],
      ['Should I put every weekend tip on one ticket?', 'No. Each added game makes the ticket less likely to win.'],
    ],
    extra: `<p>Last week’s results: ${a('weekly-review.html', 'weekly review')} and ${a('archive.html', 'results archive')}.</p>`,
  };
}
