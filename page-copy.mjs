// ZurePick page text for the home, tomorrow, weekend, 2, 3, 5 and 10 odds, safest tips, BTTS, over 2.5 and jackpot pages.
// To change wording on these pages, edit the words here. Words inside ${ } fill in by themselves.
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
        `Higher-chance singles: ${a('safest-football-tips-today.html', 'strongest football tips')}`,
        `Accas: ${a('2-odds-predictions.html', '2 odds')}, ${a('3-odds-predictions.html', '3 odds')}, ${a('5-odds-predictions.html', '5 odds')} or ${a('10-odds-predictions.html', '10 odds')}`,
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
    title: `Tomorrow Football Predictions, ${day}: Free Tips & Odds`,
    desc: 'Free football tips for tomorrow: match predictions, odds and the chance behind each pick. See tomorrow’s games early on ZurePick. No sign-up.',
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
        `More: ${a('how-accumulator-bets-work.html', 'how accumulators work')}, ${a('betting-bankroll-and-staking.html', 'staking and bankroll')}, or compare the ${a('3-odds-predictions.html', '3 odds slip')} and the ${a('safest-football-tips-today.html', 'strongest tips')}.`),
    faq: [
      ['Is there a sure 2 odds today?', 'No. A 2.00 price means a loss is a very normal result.'],
      ['How many games are in the slip?', 'It depends on the day’s prices. The slip shows the count above the total odds.'],
      ['Why is the combined chance so much lower than each pick?', 'Every leg must win. Two 70% picks both win about 49% of the time, and each extra leg lowers the figure.'],
      ['Can I place this slip on SportyBet, Bet9ja or 1xBet?', 'Add the same games and picks yourself in your betting app. Odds differ, so check the total before you confirm.'],
    ],
    extra: `<p>Step by step: ${a('how-to-add-our-slip-to-your-betting-app.html', 'how to add our slip to your betting app')}.</p>`,
  };
  if (N === 5) return {
    copy: true,
    title: `5 Odds Predictions Today, ${day}: Free Acca`,
    desc: '5 odds predictions today: a ready-made acca built for a bigger payout. Today’s slip and tomorrow’s, with the combined chance shown. Free, no sign-up.',
    h1: '5 odds predictions <em>today</em>',
    lead: 'Big payout, big swing. The 5 odds acca is our long-range slip: more games, more risk, more reward. Today’s is ready and tomorrow’s is lined up behind it. Keep the stake small and enjoy the ride.',
    eyebrow: 'Free 5 odds acca',
    text: sec('How we build it', 'One day’s games. One pick per match. Nothing that has already kicked off. We aim for 5.00 and let the slip land a touch above it when that makes the strongest combination. We start with a handful of games and add more only when the card leaves us no choice. If a day cannot honestly reach 5.00, the slip says “Best available” and tells you so.')
      + sec('What five legs really cost', 'Five picks at 75% each win together about 24% of the time. That is one in four. Add a sixth and it drops to about 18%. Every extra leg is another way to lose, and a bigger total never changes that.',
        `Want a shorter price? The ${a('3-odds-predictions.html', '3 odds slip')} is easier to land. Want to swing even harder? Try the ${a('10-odds-predictions.html', '10 odds slip')}. Check your own total with the ${a('accumulator-calculator.html', 'accumulator calculator')}.`)
      + '<h2>Play it sensibly</h2>' + list(['Set your stake before you look at the payout.', 'Keep it smaller than your 2 or 3 odds stake.', 'Never chase a lost slip with a bigger one.']),
    faq: [
      ['Can I get sure 5 odds every day?', 'No. If a 5 odds win were reliable, no bookmaker would offer that price. Treat anyone selling it as a red flag, and read are sure odds real? before you pay anyone.'],
      ['How often does a 5 odds acca win?', 'Less often than it loses. Five picks at 75% win together about 24% of the time, and every slip shows its combined chance so you see the real price.'],
      ['Why does the slip say “Best available”?', 'On thin days there are not enough strong picks to reach 5.00. We show the closest slip we can build instead of padding it with weak games.'],
      ['How much should I stake on a 5 odds acca?', 'Only an amount you could lose without a problem. Most people stake less than on a 2 or 3 odds slip. The stake size calculator can help you set it.'],
      ['Can I build my own 5 odds from your picks?', 'Yes. Take the strongest games from today’s predictions and add up the odds in the accumulator calculator.'],
    ],
    extra: `<p>Not sure which slip fits? Read ${a('how-accumulator-bets-work.html', 'how accumulator bets work')}.</p>`,
  };
  if (N === 10) return {
    copy: true,
    title: `10 Odds Predictions Today, ${day}: Free Acca`,
    desc: '10 odds predictions today: a bold ready-made acca built from fewer, bigger-priced picks across every market. Today’s slip and tomorrow’s. Free.',
    h1: '10 odds predictions <em>today</em>',
    lead: 'Swing big. The 10 odds acca goes for the fat price with fewer games, so every pick pays more. Match results, goals, both teams to score: we pull from every market we cover. Today’s slip is ready and tomorrow’s is lined up behind it.',
    eyebrow: 'Free 10 odds acca',
    text: sec('How we build the 10 odds acca', 'We want 10.00 from as few games as we can, so every pick has to pay at least 1.45. Then we search every market we cover, one pick per match, from games that have not kicked off. That usually means five to seven games. We start with our strictest chance bar and lower it step by step, to 50% at the floor, only when the day leaves us no choice. A slip that still cannot reach 10.00 is marked “Best available”.')
      + sec('The honest maths', 'Five picks at 62% each win together about 9% of the time. That is roughly one in eleven. Seven picks at 62% fall to about 3.5%. A 10 odds slip is a lottery ticket with a plan behind it, so stake what you would happily lose. When a slip includes lower-rated picks, the card tells you where its weakest one starts.',
        `Prefer a calmer ticket? The ${a('5-odds-predictions.html', '5 odds slip')} and the ${a('3-odds-predictions.html', '3 odds slip')} need fewer things to go right. Total your own slip with the ${a('accumulator-calculator.html', 'accumulator calculator')}.`),
    faq: [
      ['How many games are in a 10 odds acca?', 'Usually five to seven. Bigger-priced picks mean fewer games are needed, and the card shows the exact count above the total odds.'],
      ['Is there a sure 10 odds today?', 'No. If 10.00 were safe, nobody would offer it. Every slip shows its combined chance, and for 10 odds it usually sits in single figures or low double figures.'],
      ['Why does the slip include picks rated 55% or lower?', 'Reaching 10.00 on the strongest picks alone is hard. When we step the bar down, the card says “Includes picks from” and names the lowest rating, so nothing is hidden.'],
      ['What is a good stake for a 10 odds acca?', 'Small enough to lose without a problem. At exactly 10.00, a ₦500 stake returns ₦5,000 including your stake. Most people stake less than on a 3 odds slip.'],
    ],
    extra: '',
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
    title: `Strongest Football Tips Today, ${day} (75%+)`,
    desc: 'Strongest football tips today: our shortlist of the strongest favourites and goal picks, every one rated 75% or higher. Free on ZurePick.',
    h1: 'Strongest football tips <em>today</em>',
    eyebrow: 'Rated 75% and above',
    lead: 'This is our top shelf. Only picks rated 75% and above make the list for today and tomorrow, with the strongest first.',
    text: sec('What makes the shortlist', 'A pick needs a 75% rating and odds of at least 1.15. We take match results and goal markets, one pick per game, and leave double chance out. If only a few games qualify, you get only a few. We never pad the list.')
      + sec('What 75% really means', 'A 75% pick loses about one time in four. Put four of them in one acca and all four win only about 32% of the time.', 'Short odds also need a high win rate. At 1.30 you must win about 77 times in 100 just to break even.',
        `For one daily choice, see the ${a('pick-of-the-day.html', 'banker of the day')} and its record. To combine picks, open the ${a('2-odds-predictions.html', '2 odds')} or ${a('3-odds-predictions.html', '3 odds')} slip. Seen a “fixed match” offer? Read ${a('fixed-matches-and-sure-odds-scams.html', 'how those scams work')}.`),
    faq: [
      ['Do you offer sure wins?', 'No. Nobody can know a result before it happens, and we won’t sell you that idea.'],
      ['Is the strongest tip also the best value?', 'Not always. A very likely result can still be priced too low to be worth backing.'],
      ['What is the difference between a strongest tip and the banker?', 'This list needs a 75% rating. The banker is a single match result pick chosen with a minimum price, so its chance is often lower.'],
      ['Where can I check past results?', 'The track record page shows hit rates by market and by chance band.'],
    ],
    extra: `<p>Want to dig deeper? Read about ${a('value-betting-explained.html', 'value betting')}.</p>`,
  };
}

export function weekendCopy({ span }) {
  return {
    copy: true,
    title: `Weekend Football Predictions: Saturday & Sunday Tips, ${span}`,
    desc: 'Football predictions this weekend: Saturday and Sunday match tips, odds and kick-off times in one place. Plan your weekend with ZurePick.',
    h1: 'Weekend football <em>predictions</em>',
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

// BTTS and over/under 2.5 market pages. Returns null for markets that keep their own text.
export function marketCopy(k, { day }) {
  if (k === 'bt') return {
    title: `BTTS Predictions Today, ${day}: Both Teams to Score Tips`,
    desc: 'BTTS and GG predictions for today: games where both teams look likely to score, with odds and win chance on every pick. Free, no sign-up.',
    h1: 'Both teams to score predictions <em>today</em>',
    lead: 'Goals at both ends. These are today’s BTTS predictions and GG picks, each with its odds and win chance. Pick your games, check the price and play with a plan.',
    text: sec('BTTS and GG are the same bet', 'BTTS means both teams to score. GG means goal-goal, the name many African bettors use. It wins when each side scores at least once. A 1-1 wins. A 3-2 wins. A 3-0 loses.')
      + sec('What “Not both” means', 'Most picks here are “Both score”. When the numbers say one side is likely to be shut out, you will see “Not both” instead. It wins on any clean sheet, 0-0 included.')
      + sec('When BTTS works, and when it does not', 'It suits games where both teams score and both leak. It struggles when a strong favourite meets a weak attack, because one 3-0 sinks it. A missing striker or goalkeeper can change a game a lot, so look at team news before kick-off.',
        `New to the market? Read ${a('what-is-btts-gg-bet.html', 'what BTTS and GG mean')}, or compare it with ${a('over-2-5-goals-predictions.html', 'over 2.5 goals')} and ${a('over-2-5-goals-vs-btts.html', 'over 2.5 vs BTTS')}. The ${a('track-record.html', 'track record')} shows how these picks have done.`),
    faq: [
      ['What does GG mean in football betting?', 'Goal-goal. Both teams score at least once. It is the same as BTTS Yes.'],
      ['Are there sure GG tips today?', 'No. There are filtered picks with the percentage shown on every one, and that is all anyone can honestly offer.'],
      ['What does “Not both” mean?', 'At least one team fails to score. It is the same as BTTS No, which some bettors call NG.'],
      ['Is BTTS or over 2.5 better?', 'Neither. They overlap but they are not the same bet. A 3-0 wins over 2.5 and loses BTTS, and a 1-1 does the opposite.'],
      ['How often do BTTS picks win?', 'It is a tougher market than the goals lines, so do not expect these picks to land like strong favourites. The live 30-day figure sits at the top of the page.'],
    ],
  };
  if (k === 'ou') return {
    title: `Over 2.5 Goals Predictions Today, ${day}: Free Tips`,
    desc: 'Over 2.5 goals predictions for today: games where three goals or more look likely, plus the unders, with odds and win chance on every pick. Free.',
    h1: 'Over 2.5 goals predictions <em>today</em>',
    lead: 'Goals, please. These are the games we like for three or more, and the ones we expect to stay tight, each with its odds and win chance. Pick your goals, build your slip and play with a plan.',
    text: sec('What over 2.5 means', 'Three goals or more wins the over. A 2-1 wins. A 3-0 wins. A 1-1 loses and so does a 0-0. The under is the mirror image: two goals or fewer. Both appear on this page, and every pick is labelled.')
      + sec('When it makes sense', 'Open games, teams that score and leak. It struggles when two cautious sides meet, or when an early goal slows a game down.')
      + sec('Over 2.5 or over 1.5?', `Over 1.5 needs only two goals, so it lands more often and pays less. See ${a('over-1-5-goals-predictions.html', 'over 1.5 predictions')}. Want only the unders? Open ${a('under-2-5-goals-predictions.html', 'under 2.5')}. The lines are explained in ${a('over-under-goals-betting-explained.html', 'over/under goals betting')}, and ${a('btts-predictions.html', 'BTTS')} is the other big goals market.`),
    faq: [
      ['Does 2-1 count as over 2.5?', 'Yes. That is three goals. A 1-1 draw is only two, so it loses.'],
      ['Is over 2.5 safer than over 1.5?', 'No. Over 1.5 is easier to hit and pays less. Over 2.5 pays more and loses more.'],
      ['Why do some picks say Under 2.5?', 'This page lists both sides of the line. When the numbers favour a low-scoring game, the pick is the under.'],
      ['Are there sure over 2.5 tips today?', 'No. A game that looks made for goals can still end 1-0. Every pick shows its win chance so you can judge it.'],
    ],
  };
  if (k === 'o') return {
    title: `1X2 Predictions Today, ${day}: Free Match Tips`,
    desc: '1X2 predictions for today: home, draw and away picks rated 60% or more, with odds and win chance on every one. Free.',
    h1: '1X2 predictions <em>today</em>',
    lead: 'Home, draw or away. Today’s match result picks, each with its odds and win chance. Back the favourite you trust and leave the coin flips alone.',
    text: sec('What 1X2 means', '1 is a home win, X is a draw and 2 is an away win. The result counts after 90 minutes plus stoppage time, so extra time and penalties do not change a pick.')
      + sec('Why most picks are home or away', `A draw almost never reaches our 60% bar, so you will see far more home and away picks than draws. That reflects the market, not a bias on our side. To look at draws on their own, see ${a('draw-predictions.html', 'draw predictions')}.`)
      + sec('When the favourite is not enough', `At odds of 1.20 you must win about five times in six just to break even. Short prices leave little room for error, so compare the price with the chance before you stake. For more room, look at ${a('home-win-predictions.html', 'home win')}, ${a('away-win-predictions.html', 'away win')} or ${a('double-chance-predictions.html', 'double chance')}.`),
    faq: [
      ['What does 1X2 mean in football betting?', '1 is a home win, X is a draw and 2 is an away win. It is the simplest market in football betting: pick the final result of the game.'],
      ['Is 1X2 the same as match result?', 'Yes. Match result and 1X2 describe the same three outcomes. We use 1X2 as the market name.'],
      ['Why are there so few draw picks?', 'A draw is rarely the market’s favourite, so it seldom clears our 60% bar. The draw page ranks the games where a draw is most plausible.'],
      ['How high must a 1X2 pick rate to be listed?', 'At least 60% once the bookmaker’s margin is removed. Each pick also needs odds of at least 1.15.'],
    ],
  };
  if (k === 'dc') return {
    title: `Double Chance Predictions Today, ${day}: Free Tips`,
    desc: 'Double chance predictions for today: 1X, X2 and 12 picks rated 75% or more, with odds and win chance. Two results covered. Free.',
    h1: 'Double chance predictions <em>today</em>',
    lead: 'Two results, one bet. Home or draw, draw or away, home or away. Today’s double chance picks, each rated 75% or more.',
    text: sec('What double chance covers', '1X covers a home win or a draw. X2 covers a draw or an away win. 12 covers a home win or an away win, so only a draw loses. Pick the pair that matches your view of the game.')
      + sec('Why the bar is 75%', 'Covering two results makes a win more likely, so only the strongest picks clear the bar, and the prices are short as a result. Prices marked with ~ are worked out from the 1X2 odds, because double chance prices are not always published.')
      + sec('Do not call it safe', 'Five double chance picks in one slip still lose if one of them fails. Short prices multiply into a small return, so a cover is a way to play more carefully, not a way to win big. Keep stakes small.'),
    faq: [
      ['What is the difference between 1X and X2?', '1X covers a home win or a draw. X2 covers a draw or an away win. Both cover the draw, so they differ only in which side you back.'],
      ['What does 12 mean?', 'Home or away. It wins on any result except a draw, so it suits a game where you expect a winner but cannot tell which side.'],
      ['Is double chance the same as draw no bet?', 'No. Draw no bet refunds your stake if the game ends level. Double chance pays only if your pair of results lands.'],
      ['Why is double chance priced so low?', 'Because it covers two of the three results, it is more likely to win, and the price reflects that. There is less to gain on each pick.'],
    ],
  };
  if (k === 'o15') return {
    title: `Over 1.5 Goals Predictions Today, ${day}: Free Tips`,
    desc: 'Over 1.5 goals predictions for today: games where two goals or more look very likely, rated 75% or more, with odds and win chance. Free.',
    h1: 'Over 1.5 goals predictions <em>today</em>',
    lead: 'Two goals is all it takes. Today’s over 1.5 picks, each rated 75% or more with its odds and win chance.',
    text: sec('What over 1.5 means', 'Two goals or more wins it. A 1-1 wins and so does a 2-0. A 1-0 loses, and so does a 0-0.')
      + sec('Why it is an accumulator favourite', `Most football matches reach two goals, so this is one of the most-used legs in accumulators. Its prices are short, which is why the bar is higher here, at 75%. For how slips work, see ${a('how-accumulator-bets-work.html', 'how accumulator bets work')}.`)
      + sec('The 1-0 problem', 'Stack many over 1.5 legs and one 1-0 sinks the whole slip. A short price pays a small return, so each leg has to land nearly every time. Check the combined chance before you build a slip.'),
    faq: [
      ['Does 1-1 count as over 1.5?', 'Yes. That is two goals, so the over wins.'],
      ['Is over 1.5 the safest goals bet?', 'It lands more often than most goals lines, but it pays less. No goals line is certain, and a 1-0 or 0-0 result is a loss.'],
      ['What odds does over 1.5 pay?', 'Usually short, often under 1.50. Check the price in your own betting app before you stake.'],
      ['Can I build a slip from over 1.5 picks?', 'You can, but check the combined chance first. Several short legs can look safe and still lose to one low-scoring game.'],
    ],
  };
  return null;
}

// Jackpot page. slips = [midweek, weekend], each with its round, game count and card.
export function jackpotCopy({ slips }) {
  const block = ({ round, count, html }) => sec(`${round.mid ? 'Midweek' : 'Weekend'} jackpot predictions: ${round.label}`, count
    ? `${count} games, ${round.dates}, one pick per game. Games that have kicked off stay here with their score and result.`
    : `Games from ${round.label}, one pick per game.`) + html;
  const LAB = 'display:grid;gap:.3rem;font-weight:700;font-size:.85rem';
  const planner = `<div class="calc" id="jpplan" style="display:grid;gap:.8rem;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">`
    + `<label style="${LAB}">Games in the jackpot<select id="jpg"><option>13</option><option selected>15</option><option>17</option></select></label>`
    + `<label style="${LAB}">Doubles (2 results)<input id="jpd" type="number" min="0" value="6" inputmode="numeric"></label>`
    + `<label style="${LAB}">Triples (3 results)<input id="jpt" type="number" min="0" value="0" inputmode="numeric"></label>`
    + `<label style="${LAB}">Price of one line<input id="jpp" type="number" min="0" value="100" inputmode="decimal"></label>`
    + `<label style="${LAB}">Chance a single is right, %<input id="jps" type="number" min="1" max="99" value="55" inputmode="decimal"></label>`
    + `<label style="${LAB}">Chance a double covers it, %<input id="jpc" type="number" min="1" max="99" value="78" inputmode="decimal"></label></div>`
    + `<p id="jpo" role="status" aria-live="polite"></p>`
    + `<script>(function(){var g=function(i){return document.getElementById(i)};function f(n){return String(Math.round(n)).replace(/\\B(?=(\\d{3})+(?!\\d))/g,",")}`
    + `function run(){var n=+g("jpg").value,d=Math.max(0,Math.floor(+g("jpd").value||0)),t=Math.max(0,Math.floor(+g("jpt").value||0)),p=+g("jpp").value||0,s=(+g("jps").value||0)/100,c=(+g("jpc").value||0)/100,o=g("jpo");`
    + `if(d+t>n){o.textContent="Doubles and triples cannot be more than the games in the jackpot.";return}`
    + `var lines=Math.pow(2,d)*Math.pow(3,t),pr=Math.pow(s,n-d-t)*Math.pow(c,d);`
    + `o.textContent="You are buying "+f(lines)+" lines for "+f(lines*p)+". The chance of a perfect slip is about "+(pr>0?"1 in "+f(1/pr):"nil")+".";}`
    + `["jpg","jpd","jpt","jpp","jps","jpc"].forEach(function(i){g(i).addEventListener("input",run);g(i).addEventListener("change",run)});run()})()</script>`;
  return {
    copy: true, article: false, eyebrow: 'Midweek & weekend · free planner',
    title: 'Jackpot Predictions: Midweek & Weekend Slip, Planner',
    desc: 'Midweek and weekend jackpot predictions: a Monday to Wednesday slip, then a Thursday to Sunday slip, with scores, results and a free planner.',
    h: 'Jackpot predictions: <em>midweek &amp; weekend</em>',
    blurb: 'Midweek and weekend jackpot-style slips with results, plus a free planner for lines, cost and chance.',
    lead: 'Two slips: Monday to Wednesday, and Thursday to Sunday. We line up the games we rate, show the real price of getting every one right, and mark each result as it comes in.',
    body: slips.map(block).join('')
      + sec('What these slips are, and what they are not', 'Each one is our own long slip: one pick per game, taken from every market we cover, across the days of its round. It is not an operator’s jackpot list. Operators choose their own fixtures and we never see them in advance. If you play an operator jackpot, use the planner below with your own list.')
      + '<h2>Free jackpot planner</h2><p>Set how many games the jackpot has, how many you will cover with two results (doubles) or three (triples), and what one line costs. The planner shows your lines, your bill and the honest chance of a perfect slip.</p>' + planner
      + '<p>Cover more games and the cost doubles with every double, while the chance creeps up. That is the real trade-off in every jackpot.</p>'
      + sec('How a jackpot works', 'A jackpot asks you to call the result of a fixed list of matches, usually 13 to 17, chosen by the operator. The top prize needs every game right. Formats, prices and prize rules differ and change, so read the operator’s own rules before you play.')
      + '<h2>Fill your slip in five steps</h2>' + list([
        `<b>Rate every game.</b> Use the win chances on the ${a('1x2-predictions.html', '1X2 page')} and the ${a('football-predictions-weekend.html', 'weekend page')}. A favourite above about 65% is a natural single.`,
        `<b>Expect draws.</b> About one match in four ends level, so a 15 game jackpot usually has three or four. See ${a('draw-predictions.html', 'draw predictions')}.`,
        `<b>Double the close ones.</b> Where no result stands out, cover two. ${a('double-chance-predictions.html', 'Double chance')} shows how likely each cover is.`,
        '<b>Use triples sparingly.</b> A triple multiplies your cost by three.',
        '<b>Fix your budget first.</b> Then see what it buys on the planner.'], 'ol')
      + sec('What we do not do', `We do not publish operators’ jackpot lists, we do not sell “sure jackpot” tips and we do not take bets. If someone offers a fixed jackpot for a fee, read ${a('fixed-matches-and-sure-odds-scams.html', 'fixed matches and sure odds scams')} first. The basics are in ${a('jackpot-predictions-explained.html', 'jackpot predictions explained')}.`),
    faq: [
      ['When do the jackpot slips change?', 'Each slip changes once a week. When its round is over, it keeps its results until enough games are priced for the next one, which usually happens a few days before the round starts.'],
      ['Do finished games stay on the slip?', 'Yes. Each game that has been played shows its score and whether our pick won or lost, until the next slip for those days replaces it.'],
      ['Can anyone predict a jackpot?', 'No. You can rate every game, back the strongest favourites, cover the close ones and plan your spend. That is the best anyone can do, and anyone promising more is selling something.'],
      ['How many draws should I expect?', 'About one match in four ends level, so three or four in a 15 game jackpot. A slip with no draws at all is optimistic.'],
      ['How many lines will my slip cost?', 'Two to the power of your doubles, times three to the power of your triples. Six doubles is 64 lines. Multiply by the price of one line for the bill.'],
      ['Does the slip match my operator’s jackpot?', 'No. Operators choose their own fixtures. Our slip is built from the midweek or weekend games we price, so treat it as a guide to how we rate games, not a copy of your list.'],
    ],
  };
}

// ---------- Batch 3 ----------
export function singleCopy({ day }) {
  return {
    copy: true,
    title: `Single Bet Predictions Today, ${day}: One Game`,
    desc: 'One football single for today and tomorrow, priced near 2.00. A shot of the day and a backup, from straight home and away wins. Free.',
    h1: 'Single bet <em>prediction</em> for today',
    eyebrow: 'One game · odds near 2.00',
    lead: 'One game. One price near 2.00. Nothing else that can go wrong. Our shot of the day and a backup, ready before kick-off.',
  };
}
export const SINGLE_VS_ACCA = `<h2>Single or accumulator?</h2><p>Two games at 71% each make a slip priced near 2.0, but both must land, so the combined chance is 50%. A single at 2.00 also sits near 50%. The chance is about the same. What changes is how you lose: the slip can die on either game, the single on just one. If a late goal in leg four is the pain you know, the single removes it. The <a href="how-accumulator-bets-work.html">accumulators guide</a> has the arithmetic.</p>`;
export const SINGLE_FAQ = [
  ['What is a single bet in football?', 'A bet on one outcome of one game, settled on its own. No other leg can affect it. If your pick wins, you are paid at its price.'],
  ['How is the single shot picked?', 'For each game that has not started we take the home win and the away win, keep outcomes priced between 1.90 and 2.20 that are clearly ahead of the other side, and take the one with the highest chance. Goals markets only fill in when too few win picks exist. There is one outcome per game, and the backup comes from a different game.'],
  ['Why is the chance only about 50%?', 'Because the price is about 2.00. Odds of 2.00 mean the market sees the outcome as roughly a coin flip, and the best price in that range is usually a 48 to 52% chance.'],
  ['Can I get a single at 3 odds?', 'We keep the single shot near 2.00 on purpose. A single at 3.00 wins nearer one time in three. If you want 3 odds, the 3 odds slip spreads the risk across several shorter-priced games.'],
  ['Can I stake more on the shot of the day?', 'Decide your stake before you open the page and keep it the same every day. A shot of the day is not a signal to bet bigger, and a loss is never a reason to chase with a larger one.'],
];

export function yesterdayCopy({ day }) {
  return {
    copy: true,
    title: `Football Predictions Yesterday, ${day}: Results`,
    desc: 'Yesterday’s football predictions with the final score and a tick or cross on every pick, market by market. See what landed.',
    h1: 'Yesterday’s football <em>results</em>',
    eyebrow: 'Settled picks',
    lead: 'Yesterday’s picks, settled. Final score, tick or cross, market by market. See what landed before you read today.',
    body: prose(
      sec('How to read yesterday’s card', 'Each pick carries the final score and a mark. A tick means the pick won. A cross means it lost. Nothing is swapped after full time, so the card shows the call as it was made.')
      + sec('One day proves very little', `A 70% pick still loses three times in ten, so a bad day is not a verdict and a good one is not proof. For the longer view, use the ${a('track-record.html', 'track record')} and the ${a('weekly-review.html', 'weekly review')}. Ready for today? Go to ${a('index.html', 'today’s predictions')}.`)),
    faq: [
      ['Where can I see yesterday’s football results?', 'Right here. Every game from yesterday is listed with its final score, and each pick is marked with a tick or a cross.'],
      ['Do you change picks after the match?', 'No. The card shows the call as it was made. A pick is never swapped once the game has been played.'],
      ['Why do some games show no tick or cross?', 'A game that was postponed or is still unsettled shows its status instead. It has no mark until there is a result.'],
      ['Where can I see older days?', `Tap a day in the “Last 7 days” row on the home page, or open the ${a('archive.html', 'results archive')}.`],
    ],
  };
}

export function howCopy() {
  return {
    copy: true,
    title: 'How to Read ZurePick Tips: Cards, Odds & Win Chance',
    desc: 'New to ZurePick? See how to read a tip card, what the win chance means, how to use the slips and where every result ends up.',
    h1: 'How ZurePick <em>works</em>',
    eyebrow: 'Pick, price, chance',
    lead: 'Pick, price, chance. That is the whole card. Here is how each part gets there, and what it cannot tell you.',
    body: prose(
      sec('Read a card in ten seconds', 'Every card shows the game, our pick, the odds and a percentage chance. Tap the odds to drop a pick into your slip. After full time a tick or a cross appears, so you can see how it went.')
      + sec('Where the percentage comes from', 'Bookmaker prices carry a built-in margin, so the raw odds overstate every outcome a little. We take that margin out and rescale each market back to 100%. What is left is the chance the market itself puts on each result, and that is the percentage you see. It is not a secret formula and it is not a promise. Fixtures, scores and odds are refreshed several times a day.')
      + sec('Why some games have no tip', `A pick has to clear a minimum chance and price, and many games do not. The exact bars, and why we use them, are on ${a('how-we-pick.html', 'How we pick')}.`)
      + sec('How the slips are built', `Each slip uses one day’s games that have not started, with one pick per match. We begin with our strictest chance bar and step it down only when the day is thin, and a slip that falls short of its target is marked “Best available”. See the ${a('2-odds-predictions.html', '2 odds')}, ${a('3-odds-predictions.html', '3 odds')}, ${a('5-odds-predictions.html', '5 odds')} and ${a('10-odds-predictions.html', '10 odds')} pages.`)
      + sec('The strongest list and the banker', `The ${a('safest-football-tips-today.html', 'strongest tips')} list is every pick rated 75% or more at odds of 1.15 or better, one per game. The banker is a single match result pick a day, chosen by its own rules on the ${a('pick-of-the-day.html', 'banker of the day')} page, where every one is kept with its result.`)
      + sec('Games with no odds', 'For a few games with no bookmaker price, a team-record model built from each side’s earlier results can stand in. It has to clear the same bar, it is labelled so you can tell it apart, and it is never used to build slips.')
      + sec('What the numbers cannot do', `The picks are estimates from market prices. They use no private information, and no pick is certain: a 70% pick still loses about three times in ten. See the ${a('track-record.html', 'track record')} for how each level has done. Think a result was graded wrongly? Tell us on the ${a('contact.html', 'contact page')}.`)),
    faq: [
      ['How does ZurePick choose its football predictions?', 'It reads the bookmakers’ prices, takes out their margin, and keeps the outcomes the market rates highest, but only when they clear a minimum chance and price. Games that do not clear it get no tip.'],
      ['How should I read the chance next to a pick?', 'A 70% pick is one the market rates at about 70%, so it still loses roughly three times in ten. Treat it as a gauge of how one-sided a game looks.'],
      ['Does ZurePick use inside information?', 'No. Picks come from market prices and earlier results. Nothing here comes from private tips, and no site can promise winners.'],
      ['Why does my game show odds but no tip?', 'Odds alone do not make a tip. The pick also has to reach the minimum chance for its market, so close games are left without one.'],
    ],
  };
}

export function potdCopy({ w, n, avg, day }) {
  const pct = n ? Math.round((w / n) * 100) : 0;
  return {
    copy: true,
    title: `Banker of the Day, ${day}: Free Football Pick`,
    desc: n
      ? `One game, one call. Today’s banker of the day, how it is chosen and its record: ${w} of ${n} won (${pct}%). Free on ZurePick.`
      : 'One game, one call. Today’s banker of the day, how it is chosen and its record as it builds. Free on ZurePick.',
    h1: 'Banker of the day: <em>today’s pick and record</em>',
    eyebrow: 'One game · one call',
    lead: `One game. One call. The banker is the pick we put our name on today.${n ? ` Record so far: ${w} of ${n} won (${pct}%).` : ''}`,
    text: sec('How the banker is chosen', 'We look at today’s games that have not kicked off and take the match result pick (home, draw or away) with the highest chance. It has to clear one of two bars. The first: a chance of 65% or more at odds of 1.30 or better. If no game clears it, the second: a chance of 60% or more at odds of 1.20 or better. If neither is met, there is no banker that day.', `On some days the banker appears later, once more prices are in. Once it is named it is saved and does not change, so the record cannot be edited after the fact. The full method is on ${a('how-we-pick.html', 'How we pick')}.`)
      + sec('What the record means', n
        ? `${w} of ${n} settled bankers have won (${pct}%), at average odds of ${avg}. That is a small sample, so read it as a guide and not a verdict. We claim no profit from it: at short odds, one loss takes back several wins.`
        : 'The record builds as days finish. With only a few settled bankers it would mean very little, so we say nothing about it until there is more to show.')
      + sec('A banker is not a guarantee', `In betting talk a banker sounds like a sure thing. Here it only means our strongest call of the day, and a 70% pick still loses about three times in ten. Keep the stake small. Read ${a('what-is-a-banker-bet.html', 'what a banker bet really is')}, or see the ${a('safest-football-tips-today.html', 'strongest tips')} for a longer list of high-chance picks.`),
    faq: [
      ['What is the banker of the day?', 'The one match result pick we rate highest each day, as long as it clears a minimum chance and price. It is a strong call, not a guarantee.'],
      ['When is today’s banker named?', 'As soon as a game clears the bar, usually in the morning. If prices come late it can appear later, and some days there is none.'],
      ['Can the banker change during the day?', 'No. Once it is named it is saved, and it is never swapped.'],
      ['Does the banker win more often than other picks?', 'It is chosen for the highest chance on the day, but it still loses. The record above shows how it has done, and the sample is small.'],
    ],
  };
}

export function africanCopy() {
  return {
    copy: true,
    title: 'African Football Predictions Today: NPFL, CAF & More',
    desc: 'Free African football predictions today: NPFL, CAF Champions League, Botola Pro, Tunisia and more, with odds, win chance and every kick-off in WAT.',
    h1: 'African football predictions &amp; tips <em>today</em>',
    lead: 'From Lagos to Casablanca. The NPFL, CAF Champions League, Botola Pro and more, every kick-off in WAT, with odds and picks where the prices are out.',
    text: sec('What this page covers', `One page for football across the continent: the Nigeria Premier Football League, the CAF Champions League and Confederation Cup, Botola Pro in Morocco, Tunisian Ligue 1, the Girabola in Angola, and games in Kenya, Ghana, Uganda, Tanzania and beyond when they are on the schedule. Every kick-off is in West Africa Time, so there is no sum to do in your head.`,
      `Want one league on its own? Go to ${a('npfl-predictions.html', 'NPFL')}, ${a('caf-champions-league-predictions.html', 'CAF Champions League')}, ${a('botola-pro-predictions.html', 'Botola Pro')} or ${a('tunisian-ligue-1-predictions.html', 'Tunisian Ligue 1')}.`)
      + sec('No price yet', 'Some competitions have full bookmaker odds and others have none yet, and those games show “odds not out yet”. We would rather leave a game without a tip than force one.')
      + sec('Why African games ask for a lighter touch')
      + list(['<b>Less information.</b> Fewer reporters and fewer published injuries mean prices can be less sharp, so your own knowledge of a team matters more.', '<b>Strong home advantage.</b> Travel, pitches and heat make away wins harder. Check the home and away record, not only the table.', '<b>Fixture changes.</b> Dates and times move more often, so check the kick-off on the card before you bet.', '<b>Smaller samples.</b> A few games can swing the numbers. Keep stakes small and treat any percentage as a guide.'])
      + sec('Betting on African matches sensibly', `Set a budget, keep each stake to 1% to 2% of it and never chase a loss. Use ${a('football-predictions-nigeria-time-wat.html', 'our time guide')} to convert kick-offs and ${a('betting-tips-for-sportybet-bet9ja-msport-1xbet.html', 'the bookmaker guide')} to rebuild a slip in your app.`),
    faq: [
      ['Where can I find African football predictions today?', 'On this page. It lists today’s and the next two days of fixtures from African leagues and CAF competitions, with odds and win chance where bookmakers publish them.'],
      ['Which African leagues does ZurePick cover?', 'The NPFL, CAF Champions League and Confederation Cup, Botola Pro, Tunisian Ligue 1, the Girabola, and other leagues that appear on the schedule, such as Kenya, Ghana, Uganda and Tanzania.'],
      ['Is home advantage bigger in African football?', 'Often, because of travel, pitches and heat. Check each team’s home and away record instead of assuming.'],
    ],
  };
}

// ---------- Batch 4: How we pick ----------
export function howWePickCopy({ bands, hi, banker }) {
  const total = bands.reduce((s, b) => s + b.n, 0);
  const [b0, b1] = bands;
  const trend = total < 40 || b0.n < 20 || b1.n < 20
    ? 'There are too few settled picks to say whether higher ratings win more often, so the table is shown as it stands.'
    : b1.r > b0.r
      ? 'Picks rated 70–79% have won more often than those rated 60–69%, which is the idea behind having a bar at all.'
      : 'Higher ratings have not pulled clearly ahead yet, so the bars stay under review.';
  const rows = bands.map((b) => `<tr><td>${b.l}</td><td>${b.n}</td><td>${b.w}</td><td><b>${b.r == null ? '–' : b.r + '%'}</b></td></tr>`).join('');
  const table = `<div class="sc"><table><thead><tr><th>Chance shown</th><th>Picks</th><th>Won</th><th>Strike rate</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  const bars = `<div class="sc"><table><thead><tr><th>Market</th><th>Minimum chance</th></tr></thead><tbody><tr><td>Match result (1X2)</td><td>60%</td></tr><tr><td>Over/under 2.5 goals</td><td>60%</td></tr><tr><td>Both teams to score</td><td>60%</td></tr><tr><td>Over/under 3.5 goals</td><td>70%</td></tr><tr><td>Double chance</td><td>75%</td></tr><tr><td>Over 1.5 goals</td><td>75%</td></tr></tbody></table></div>`;
  const bpct = banker.n ? Math.round((banker.w / banker.n) * 100) : 0;
  return {
    copy: true,
    title: 'How We Pick: The Method Behind Every ZurePick Tip',
    desc: 'The method behind ZurePick’s football tips: a minimum chance, a minimum price, one pick per game, and the banker’s full record.',
    h1: 'How we <em>pick</em>',
    eyebrow: 'Chance bar · price bar · one pick per game',
    lead: 'No secret formula. A tip has to clear a chance bar and a price bar, and the banker has to clear one more. Here is the method, and what it has produced so far.',
    body: prose(sec('Three tests every tip must pass', 'First, the chance. Each market has a minimum, and a pick below it is not published:')
      ) + bars + prose(
      `<p>Second, the price: odds of at least 1.15. Third, one pick per game, and the game must not have started. Fail any test and the game gets no tip. Want the plain tour of a card first? Read ${a('how-it-works.html', 'how it works')}.</p>`
      + sec('Why there is a bar at all', `Here are our last 30 days across match result, over/under 2.5 and both teams to score, grouped by the chance shown before kick-off.`)
      ) + table + prose(
      `<p>${trend} It is a small sample, and the bars will be reviewed as it grows. The full scorecard is on the ${a('track-record.html', 'track record')}.</p>`
      + sec('The banker has a harder test', 'One match result pick a day. The first bar is a chance of 65% or more at odds of 1.30 or better. If nothing clears it, the second bar is 60% or more at odds of 1.20 or better. If neither is met, there is no banker that day. Once named, it is saved and never swapped.')
      + sec('The banker’s record', banker.n
        ? `${banker.w} of ${banker.n} settled bankers have won (${bpct}%). That is a small sample, so read it as a guide, and we claim no profit from it. Every banker is listed with its result on the ${a('pick-of-the-day.html', 'banker of the day')} page.`
        : `The record builds as days finish, and every banker is listed with its result on the ${a('pick-of-the-day.html', 'banker of the day')} page.`)
      + sec('How the slips use the same picks', `Slips draw on the same published picks: one day’s games, one pick per match. The chance bar starts at 70% and steps down towards 50% only when the day is thin, and a slip that falls short of its target is marked “Best available”. See the ${a('2-odds-predictions.html', '2 odds')}, ${a('3-odds-predictions.html', '3 odds')}, ${a('5-odds-predictions.html', '5 odds')} and ${a('10-odds-predictions.html', '10 odds')} pages.`)
      + sec('What we do not do', 'We do not use private information. We do not sell fixed matches, VIP groups or guaranteed wins, because none of them are real. No pick here is certain, and a 70% pick still loses about three times in ten.')),
    faq: [
      ['What is the minimum chance for a ZurePick tip?', 'It depends on the market: 60% for match result, over/under 2.5 and both teams to score, 70% for over/under 3.5, and 75% for double chance and over 1.5. Every tip also needs odds of at least 1.15.'],
      ['How is the banker different from a normal tip?', 'A normal tip only has to clear its market’s chance bar. The banker is one match result pick a day with a higher bar on both chance and price, and a record kept in full.'],
      ['How often do high-rated picks win?', hi.n >= 20
        ? `Over the last 30 days, ${hi.w} of ${hi.n} picks rated 70% or more won (${hi.r}%), across match result, over/under 2.5 and both teams to score. Read that with care. It is a record, not a promise.`
        : 'There are not enough settled picks rated 70% or more yet to give a fair rate. The track record page has the latest.'],
      ['Do you change the bars to flatter the record?', 'The bars are written on this page for anyone to check, and we review them as the record grows. A pick that misses the bar is left out, not adjusted.'],
    ],
  };
}
