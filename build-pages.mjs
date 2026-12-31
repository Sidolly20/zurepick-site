import {atomicJsonText,readJson} from './storage.mjs';
// Builds the whole ZurePick website from data/*.json: history, every page (SEO pre-rendered), sitemap and robots.
// Run after generate.mjs. Set SITE_URL when you move to your own domain.
import { careFor } from './care-card.mjs';
import { introFor, describe, longFor } from './intros.mjs';
import fs from 'node:fs';
import { resolveAssetVersion, isIndexableSelfCanonicalHtml } from './release-governance.mjs';
import { renderAccountability } from './audit-predictions.mjs';
import { liveHtml, logoImg, emblemOf, setCrests, setPreviews, MK, TZ, MIN, pick, won, settled, esc, board, comboHtml, jackpotHtml, singles, singleHtml, singleRecord, statsHtml, visible, slipList, legStatus, fixturesByDay, standingsHtml, leagueTest, state, hm } from './render.js';
import { bannerHtml } from './manual.mjs';
import { jackpotRounds } from './jackpot-round.mjs';
import { teamKey } from './teams.js';
import { evaluateFixtureQuality, applyConfidenceGate } from './data-quality-gate.mjs';
import { loadApprovedMatchPages, applyApprovedMatchIndexation } from './match-indexation-governance.mjs';
const MATCH_INDEXATION_REGISTER = loadApprovedMatchPages(process.cwd());
const APPROVED_MATCH_PAGES = new Set(MATCH_INDEXATION_REGISTER.pages.map((x) => x.file));
const BUILD = resolveAssetVersion(process.cwd());
const BUILT = new Set(); // every page this run writes; reskin-legacy.mjs updates the rest
const SITE = (process.env.SITE_URL || 'https://zurepick.com').replace(/\/$/, '');
const dstr = (o) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(Date.now() + o * 864e5));
const nice = (o) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(Date.now() + o * 864e5));
const short = (o) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(Date.now() + o * 864e5));

// ---- history: every finished match with pre-match odds, each market's pick and result ----
let H = readJson('data/history.json', {});
const snaps = {}, files = {};
for (const f of fs.readdirSync('data').filter((f) => /^\d{4}-\d\d-\d\d\.json$/.test(f))) {
  const j = readJson('data/' + f); snaps[j.date] = j.matches; files[j.date] = j;
  for (const m of j.matches) {
    if (!settled(m)) continue;
    const p = {}; for (const k in MK) { const x = pick(m, k); if (x && !x.model) p[k] = [x.i, x.c, x.od, won(m, k, x) ? 1 : 0]; }
    if (Object.keys(p).length) H[m.id] = { d: m.d.slice(0, 10), lg: m.lg, cn: m.cn, h: m.h, a: m.a, sc: m.sc, p };
  }
}

// ---- team-record model for fixtures without odds (Poisson on goals scored/conceded in tracked results) ----
let RES = readJson('data/results.json', {});
{ const R2 = {}; for (const r of Object.values(RES)) R2[`${r[0]}|${teamKey(r[1])}|${teamKey(r[2])}`] = r; RES = R2; } // one record per real match, whichever source it came from
for (const d in snaps) for (const m of snaps[d]) if (settled(m)) RES[`${m.d.slice(0, 10)}|${teamKey(m.h)}|${teamKey(m.a)}`] = [m.d.slice(0, 10), m.h, m.a, m.sc[0], m.sc[1]];
atomicJsonText('data/results.json', JSON.stringify(RES));
{
  const R = Object.values(RES).sort((a, b) => a[0].localeCompare(b[0])), T = {}; let ri = 0, G = 0, N = 0;
  const add = ([, h, a, x, y]) => { for (const [t, f, c] of [[h, x, y], [a, y, x]]) { const r = (T[teamKey(t)] ??= { n: 0, f: 0, c: 0 }); r.n++; r.f += f; r.c += c; } G += x + y; N += 2; };
  const pois = (l, k) => Math.exp(-l) * l ** k / [1, 1, 2, 6, 24, 120, 720, 5040, 40320][k];
  for (const d of Object.keys(snaps).sort()) {
    while (ri < R.length && R[ri][0] < d) add(R[ri++]); // only results from BEFORE the match day, so finished games are never predicted from their own score
    const g = N ? G / N : 1.35, K = 2;
    for (const m of snaps[d]) {
      delete m.pm; const A = T[teamKey(m.h)], B = T[teamKey(m.a)]; if (m.o || !A || !B || A.n < 3 || B.n < 3) continue;
      const att = (t) => (t.f + K * g) / (t.n + K), def = (t) => (t.c + K * g) / (t.n + K);
      const lh = Math.min(4, (att(A) * def(B) / g) * 1.1), la = Math.min(4, (att(B) * def(A) / g) / 1.1); let h = 0, dr = 0, aw = 0;
      for (let x = 0; x < 9; x++) for (let y = 0; y < 9; y++) { const p = pois(lh, x) * pois(la, y); if (x > y) h += p; else if (x == y) dr += p; else aw += p; }
      const t = h + dr + aw; m.pm = [Math.round((h / t) * 100), Math.round((dr / t) * 100), Math.round((aw / t) * 100)]; m.modelSampleSize = Math.min(A.n, B.n);
    }
    atomicJsonText('data/' + d + '.json', JSON.stringify({ ...files[d], date: d, matches: snaps[d] }));
  }
}
// Phase V-D: attach a publication decision to upcoming fixtures in memory.
 // Historical scores and stored model records remain untouched by the pre-match gate.
const feedConflictLedger = readJson('data/feed-conflicts.json', { items: [] });
const feedConflicts = Array.isArray(feedConflictLedger.items) ? feedConflictLedger.items : [];
for (const [day, matches] of Object.entries(snaps)) {
  const snapshotUpdatedAt = files[day]?.updated || null;
  for (const m of matches) {
    const q = evaluateFixtureQuality(m, { snapshotUpdatedAt, conflicts: feedConflicts });
    if (q.decision === 'not-applicable') continue;
    m.qualityGate = q;
    m.qualityConfidence = applyConfidenceGate(m, q);
  }
}
atomicJsonText('data/history.json', JSON.stringify(H));
const HV = Object.values(H);
function rate(k, days = 30, lo = 0, hi = 101) {
  const cut = dstr(-days); let n = 0, w = 0;
  for (const h of HV) { const p = h.p[k]; if (h.d >= cut && p && p[1] >= lo && p[1] < hi) { n++; w += p[3]; } }
  return { n, w, r: n ? Math.round((w / n) * 100) : null };
}

// ---- pages ----
const MKT = {
  o: ['1x2-predictions.html', '1X2 Predictions', 'Match result (1X2)', 'The 1X2 market is the classic match-result bet: 1 is a home win, X is a draw and 2 is an away win. Every pick below is the outcome the bookmaker prices as most likely, with the bookmaker margin removed, so the percentage is the market’s own implied chance.'],
  dc: ['double-chance-predictions.html', 'Double Chance Predictions', 'Double chance', 'Double chance covers two of the three results (1X, 12 or X2), so it wins more often than a straight 1X2 pick but pays less. It suits matches where you trust one side not to lose but cannot call the winner.'],
  ou: ['over-2-5-goals-predictions.html', 'Over 2.5 Goals Predictions', 'Over/Under 2.5 goals', 'Over 2.5 goals wins when the match has three or more goals; Under 2.5 wins with two or fewer. Picks lean on the bookmaker’s goal-line prices and show the implied chance for each side.'],
  o15: ['over-1-5-goals-predictions.html', 'Over 1.5 Goals Predictions', 'Over/Under 1.5 goals', 'Over 1.5 goals needs at least two goals in the match. It is a lower-risk goals market with shorter odds than Over 2.5, which is why it is a popular accumulator leg.'],
  bt: ['btts-predictions.html', 'Both Teams to Score Predictions', 'Both teams to score (BTTS)', 'Both teams to score (BTTS or GG) wins when each side scores at least once, whatever the final result. A 1-1 draw and a 4-3 win both count.'],
};
const LG = [
  { id: 39, slug: 'premier-league', name: 'Premier League', cn: 'England', names: ['Premier League'], countries: ['england'], intro: 'The Premier League is the top division of English football: 20 clubs, each playing 38 matches.' },
  { id: 140, slug: 'la-liga', name: 'La Liga', cn: 'Spain', names: ['La Liga', 'LaLiga', 'Primera Division'], countries: ['spain'], intro: 'La Liga is the top division of Spanish football: 20 clubs, each playing 38 matches.' },
  { id: 135, slug: 'serie-a', name: 'Serie A', cn: 'Italy', names: ['Serie A'], countries: ['italy'], intro: 'Serie A is the top division of Italian football: 20 clubs, each playing 38 matches.' },
  { id: 78, slug: 'bundesliga', name: 'Bundesliga', cn: 'Germany', names: ['Bundesliga'], countries: ['germany'], intro: 'The Bundesliga is the top division of German football: 18 clubs, each playing 34 matches.' },
  { id: 61, slug: 'ligue-1', name: 'Ligue 1', cn: 'France', names: ['Ligue 1'], countries: ['france'], intro: 'Ligue 1 is the top division of French football: 18 clubs, each playing 34 matches.' },
  { id: 2, slug: 'champions-league', name: 'UEFA Champions League', cn: 'Europe', names: ['UEFA Champions League', 'Champions League'], countries: [], intro: 'The UEFA Champions League is Europe’s top club competition, played as a league phase followed by knockout rounds.', cup: true },
  { id: 3, slug: 'europa-league', name: 'UEFA Europa League', cn: 'Europe', names: ['UEFA Europa League', 'Europa League'], countries: [], intro: 'The UEFA Europa League is UEFA’s second club competition, played as a league phase followed by knockout rounds.', cup: true },
  { id: 848, slug: 'conference-league', name: 'UEFA Conference League', cn: 'Europe', names: ['UEFA Europa Conference League', 'UEFA Conference League', 'Conference League', 'Europa Conference League'], countries: [], intro: 'The UEFA Conference League is UEFA’s third club competition, played as a league phase followed by knockout rounds.', cup: true },
  { id: 40, slug: 'championship', name: 'Championship', cn: 'England', names: ['Championship', 'EFL Championship'], countries: ['england'], intro: 'The EFL Championship is the second tier of English football: 24 clubs, each playing 46 matches.' },
  { id: 88, slug: 'eredivisie', name: 'Eredivisie', cn: 'Netherlands', names: ['Eredivisie'], countries: ['netherlands'], intro: 'The Eredivisie is the top division of Dutch football: 18 clubs, each playing 34 matches.' },
  { id: 94, slug: 'primeira-liga', name: 'Primeira Liga', cn: 'Portugal', names: ['Primeira Liga', 'Liga Portugal', 'Liga Portugal Betclic'], countries: ['portugal'], intro: 'The Primeira Liga is the top division of Portuguese football: 18 clubs, each playing 34 matches.' },
  { id: 179, slug: 'scottish-premiership', name: 'Scottish Premiership', cn: 'Scotland', names: ['Premiership', 'Scottish Premiership'], countries: ['scotland'], intro: 'The Scottish Premiership is the top division of Scottish football: 12 clubs, who split into a top and a bottom six after 33 games each.' },
  { id: 253, slug: 'mls', name: 'MLS', cn: 'USA', names: ['MLS', 'Major League Soccer'], countries: ['usa'], intro: 'Major League Soccer is the top flight in the United States and Canada: 30 clubs, two conferences and a play-off race that runs deep into the autumn.' },
  { id: 100038, slug: 'segunda-division', name: 'Segunda División', cn: 'Spain', names: ['Segunda División', 'Segunda Division', 'LaLiga 2'], countries: ['spain'], intro: 'The Segunda División is the second tier of Spanish football, one level below La Liga.' },
  { id: 100089, slug: 'ligue-2', name: 'Ligue 2', cn: 'France', names: ['Ligue 2'], countries: ['france'], intro: 'Ligue 2 is the second tier of French football, one level below Ligue 1.' },
  { id: 100100, slug: 'serie-b', name: 'Serie B', cn: 'Italy', names: ['Serie B'], countries: ['italy'], intro: 'Serie B is the second tier of Italian football, one level below Serie A.' },
  { id: 100094, slug: '2-bundesliga', name: '2. Bundesliga', cn: 'Germany', names: ['2. Bundesliga', '2 Bundesliga'], countries: ['germany'], intro: 'The 2. Bundesliga is the second tier of German football, one level below the Bundesliga.' },
  { id: 100026, slug: 'allsvenskan', name: 'Allsvenskan', cn: 'Sweden', names: ['Allsvenskan'], countries: ['sweden'], intro: 'Allsvenskan is the top division of Swedish football.' },
  { id: 100085, slug: 'liga-profesional', name: 'Liga Profesional', cn: 'Argentina', names: ['Liga Profesional de Fútbol', 'Liga Profesional de Futbol', 'Liga Profesional'], countries: ['argentina'], intro: 'The Liga Profesional de Fútbol is the top division of Argentine football.' },
  { id: 100080, slug: 'categoria-primera-a', name: 'Categoría Primera A', cn: 'Colombia', names: ['Categoría Primera A', 'Categoria Primera A'], countries: ['colombia'], intro: 'The Categoría Primera A is the top division of Colombian football.' },
  { id: 41, slug: 'league-one', name: 'League One', cn: 'England', names: ['League One'], countries: ['england'], intro: 'League One is the third tier of English football, one level below the Championship.' },
  { id: 100025, slug: 'ekstraklasa', name: 'Ekstraklasa', cn: 'Poland', names: ['Ekstraklasa'], countries: ['poland'], intro: 'The Ekstraklasa is the top division of Polish football.' },
  { id: 100014, slug: 'pro-league', name: 'Pro League', cn: 'Belgium', names: ['Pro League', 'Jupiler Pro League'], countries: ['belgium'], intro: 'The Pro League is the top division of Belgian football.' },
  { id: 100054, slug: 'eliteserien', name: 'Eliteserien', cn: 'Norway', names: ['Eliteserien'], countries: ['norway'], intro: 'The Eliteserien is the top division of Norwegian football.' },
  { id: 100028, slug: 'npfl', name: 'Nigeria Premier Football League', cn: 'Nigeria', names: ['Nigeria Premier Football League', 'NPFL'], countries: ['nigeria'], intro: 'The Nigeria Premier Football League is the top division of Nigerian football.' },
  { id: 12, slug: 'caf-champions-league', name: 'CAF Champions League', cn: 'Africa', names: ['CAF Champions League'], countries: [], intro: 'The CAF Champions League is Africa’s top club competition, run by the Confederation of African Football, with a group stage followed by knockout rounds.' },
  { id: 100053, slug: 'botola-pro', name: 'Botola Pro', cn: 'Morocco', names: ['Botola Pro'], countries: ['morocco'], intro: 'The Botola Pro is the top division of Moroccan football.' },
  { id: 100047, slug: 'tunisian-ligue-1', name: 'Tunisian Ligue 1', cn: 'Tunisia', names: ['Tunisian Ligue Professionnelle 1', 'Ligue 1'], countries: ['tunisia'], intro: 'The Tunisian Ligue Professionnelle 1 is the top division of Tunisian football.' },
  { id: 203, slug: 'super-lig', name: 'Süper Lig', cn: 'Turkey', names: ['Süper Lig', 'Super Lig', 'Trendyol Süper Lig', 'Trendyol Super Lig'], countries: ['turkey', 'turkiye'], intro: 'Turkey’s top division, where Galatasaray, Fenerbahçe and Beşiktaş chase the title in some of the loudest stadiums in the game.' },
  { id: 71, slug: 'brasileirao', name: 'Brasileirão Serie A', cn: 'Brazil', names: ['Brasileirão Serie A', 'Brasileirao Serie A', 'Brasileirão', 'Serie A Betano'], countries: ['brazil'], intro: 'Brazil’s top division: 20 clubs and 38 rounds on a calendar that follows its own rhythm, not Europe’s.' },
  { id: 262, slug: 'liga-mx', name: 'Liga MX', cn: 'Mexico', names: ['Liga MX', 'Liga MX Apertura', 'Liga MX Clausura'], countries: ['mexico'], intro: 'Mexico’s top league plays two short seasons a year, the Apertura and the Clausura, and each one ends in a Liguilla play-off.' },
  { id: 0, slug: 'african-football', name: 'African Football', cn: 'Africa', names: ['Nigeria Premier Football League', 'NPFL', 'CAF Champions League', 'CAF Confederation Cup', 'Botola Pro', 'Tunisian Ligue Professionnelle 1', 'Girabola', 'FKF Premier League', 'Premier League', 'Ligue 1', 'Ligi kuu Bara', 'Super League', 'Premier Soccer League', 'Betway Premiership', 'National Soccer League'], countries: ['nigeria', 'world', 'morocco', 'tunisia', 'angola', 'kenya', 'ghana', 'uganda', 'ethiopia', 'tanzania', 'zambia', 'malawi', 'zimbabwe', 'south africa', 'egypt', 'algeria', 'senegal', 'rwanda', 'botswana'], intro: 'Football from across the continent in one place: the Nigeria Premier Football League, CAF Champions League and Confederation Cup, Morocco, Tunisia, Angola, Kenya and more, with every kick-off in West Africa Time.' },
  { id: 307, slug: 'saudi-pro-league', name: 'Saudi Pro League', cn: 'Saudi Arabia', names: ['Pro League', 'Saudi Pro League', 'Roshn Saudi League'], countries: ['saudi'], intro: 'The top division of Saudi football, home to Al Hilal, Al Nassr and Al Ittihad, with evening kick-offs that fall in the afternoon and early evening on a Nigerian clock.' },
  { id: 98, slug: 'j1-league', name: 'J1 League', cn: 'Japan', names: ['J1 League', 'J.League', 'J League'], countries: ['japan'], intro: 'Japan’s top division, known for tidy, high-tempo football and a season that finishes in early winter.' },
  { id: 100095, slug: 'campeonato-de-portugal', name: "Campeonato de Portugal", cn: 'Portugal', names: ["Campeonato de Portugal"], countries: ['portugal'], logo: 'https://sports.bzzoiro.com/img/league/95/', intro: "Campeonato de Portugal is a football competition in Portugal. Fixtures, results and tips from the games we track." },
  { id: 100091, slug: 'national-league', name: "National League", cn: 'England', names: ["National League"], countries: ['england'], logo: 'https://sports.bzzoiro.com/img/league/91/', intro: "National League is a football competition in England. Fixtures, results and tips from the games we track." },
  { id: 100087, slug: 'league-two', name: "League Two", cn: 'England', names: ["League Two"], countries: ['england'], logo: 'https://sports.bzzoiro.com/img/league/87/', intro: "League Two is a football competition in England. Fixtures, results and tips from the games we track." },
  { id: 100108, slug: 'eerste-divisie', name: "Eerste Divisie", cn: 'Netherlands', names: ["Eerste Divisie"], countries: ['netherlands'], logo: 'https://sports.bzzoiro.com/img/league/108/', intro: "Eerste Divisie is a football competition in Netherlands. Fixtures, results and tips from the games we track." },
  { id: 100101, slug: 'serie-c', name: "Serie C, Girone A", cn: 'Italy', names: ["Serie C, Girone A"], countries: ['italy'], logo: 'https://sports.bzzoiro.com/img/league/101/', intro: "Serie C, Girone A is a football competition in Italy. Fixtures, results and tips from the games we track." },
  { id: 100088, slug: 'liga-portugal-2', name: "Liga Portugal 2", cn: 'Portugal', names: ["Liga Portugal 2"], countries: ['portugal'], logo: 'https://sports.bzzoiro.com/img/league/88/', intro: "Liga Portugal 2 is a football competition in Portugal. Fixtures, results and tips from the games we track." },
  { id: 100107, slug: 'trendyol-1-lig', name: "Trendyol 1. Lig", cn: 'Turkey', names: ["Trendyol 1. Lig"], countries: ['turkey'], logo: 'https://sports.bzzoiro.com/img/league/107/', intro: "Trendyol 1. Lig is a football competition in Turkey. Fixtures, results and tips from the games we track." },
  { id: 100098, slug: 'girabola', name: "Girabola", cn: 'Angola', names: ["Girabola"], countries: ['angola'], logo: 'https://sports.bzzoiro.com/img/league/98/', intro: "Girabola is a football competition in Angola. Fixtures, results and tips from the games we track." },
  { id: 100082, slug: 'liga-3', name: "Liga 3", cn: 'Portugal', names: ["Liga 3"], countries: ['portugal'], logo: 'https://sports.bzzoiro.com/img/league/82/', intro: "Liga 3 is a football competition in Portugal. Fixtures, results and tips from the games we track." },
  { id: 100023, slug: 'superliga', name: "Superliga", cn: 'Romania', names: ["Superliga"], countries: ['romania'], logo: 'https://sports.bzzoiro.com/img/league/23/', intro: "Superliga is a football competition in Romania. Fixtures, results and tips from the games we track." },
  { id: 100099, slug: 'czech-first-league', name: "Czech First League", cn: 'Czech Republic', names: ["Czech First League"], countries: ['czech republic'], logo: 'https://sports.bzzoiro.com/img/league/99/', intro: "Czech First League is a football competition in Czech Republic. Fixtures, results and tips from the games we track." },
  { id: 100097, slug: 'challenger-pro-league', name: "Challenger Pro League", cn: 'Belgium', names: ["Challenger Pro League"], countries: ['belgium'], logo: 'https://sports.bzzoiro.com/img/league/97/', intro: "Challenger Pro League is a football competition in Belgium. Fixtures, results and tips from the games we track." },
  { id: 100024, slug: 'stoiximan-super-league', name: "Stoiximan Super League", cn: 'Greece', names: ["Stoiximan Super League"], countries: ['greece'], logo: 'https://sports.bzzoiro.com/img/league/24/', intro: "Stoiximan Super League is a football competition in Greece. Fixtures, results and tips from the games we track." },
  { id: 100110, slug: 'ziraat-turkiye-kupasi', name: "Ziraat Turkiye Kupasi", cn: 'Turkey', names: ["Ziraat Turkiye Kupasi"], countries: ['turkey'], logo: 'https://sports.bzzoiro.com/img/league/110/', intro: "Ziraat Turkiye Kupasi is a football competition in Turkey. Fixtures, results and tips from the games we track." },
  { id: 100105, slug: 'ligue-3', name: "Ligue 3", cn: 'France', names: ["Ligue 3"], countries: ['france'], logo: 'https://sports.bzzoiro.com/img/league/105/', intro: "Ligue 3 is a football competition in France. Fixtures, results and tips from the games we track." },
  { id: 100104, slug: 'a-league-men', name: "A-League Men", cn: 'Australia', names: ["A-League Men"], countries: ['australia'], logo: 'https://sports.bzzoiro.com/img/league/104/', intro: "A-League Men is a football competition in Australia. Fixtures, results and tips from the games we track." },
  { id: 100015, slug: 'super-league', name: "Super League", cn: 'Switzerland', names: ["Super League"], countries: ['switzerland'], logo: 'https://sports.bzzoiro.com/img/league/15/', intro: "Super League is a football competition in Switzerland. Fixtures, results and tips from the games we track." },
  { id: 100034, slug: 'brasileirao-serie-b', name: "Brasileir\u00e3o Serie B", cn: 'Brazil', names: ["Brasileir\u00e3o Serie B"], countries: ['brazil'], logo: 'https://sports.bzzoiro.com/img/league/34/', intro: "Brasileir\u00e3o Serie B is a football competition in Brazil. Fixtures, results and tips from the games we track." },
  { id: 100022, slug: 'parva-liga', name: "Parva Liga", cn: 'Bulgaria', names: ["Parva Liga"], countries: ['bulgaria'], logo: 'https://sports.bzzoiro.com/img/league/22/', intro: "Parva Liga is a football competition in Bulgaria. Fixtures, results and tips from the games we track." },
  { id: 100096, slug: 'austrian-bundesliga', name: "Austrian Bundesliga", cn: 'Austria', names: ["Austrian Bundesliga"], countries: ['austria'], logo: 'https://sports.bzzoiro.com/img/league/96/', intro: "Austrian Bundesliga is a football competition in Austria. Fixtures, results and tips from the games we track." },
  { id: 100050, slug: 'k-league-1', name: "K League 1", cn: 'South Korea', names: ["K League 1"], countries: ['south korea'], logo: 'https://sports.bzzoiro.com/img/league/50/', intro: "K League 1 is a football competition in South Korea. Fixtures, results and tips from the games we track." },
  { id: 100112, slug: 'ligapro-serie-a', name: "LigaPro Serie A", cn: 'Ecuador', names: ["LigaPro Serie A"], countries: ['ecuador'], logo: 'https://sports.bzzoiro.com/img/league/112/', intro: "LigaPro Serie A is a football competition in Ecuador. Fixtures, results and tips from the games we track." },
  { id: 100111, slug: 'liga-de-primera', name: "Liga de Primera", cn: 'Chile', names: ["Liga de Primera"], countries: ['chile'], logo: 'https://sports.bzzoiro.com/img/league/111/', intro: "Liga de Primera is a football competition in Chile. Fixtures, results and tips from the games we track." },
  { id: 100084, slug: 'danish-superliga', name: "Danish Superliga", cn: 'Denmark', names: ["Danish Superliga"], countries: ['denmark'], logo: 'https://sports.bzzoiro.com/img/league/84/', intro: "Danish Superliga is a football competition in Denmark. Fixtures, results and tips from the games we track." },
  { id: 100109, slug: 'nike-liga', name: "Nik\u00e9 liga", cn: 'Slovakia', names: ["Nik\u00e9 liga"], countries: ['slovakia'], logo: 'https://sports.bzzoiro.com/img/league/109/', intro: "Nik\u00e9 liga is a football competition in Slovakia. Fixtures, results and tips from the games we track." },
];
import { ODDS, GUIDES, TOOLS, GLOSSARY } from './extra-pages.mjs';
import { makePreviews } from './previews.mjs';
import { leaguePulse } from './leaguepage.mjs';
import { leagueRankings } from './league-rankings.mjs';
import { guidesHub } from './guides-hub.mjs';
import { applyEvidenceIndexation } from './evidence-indexation.mjs';
import { applyHonestLastmod } from './sitemap-lastmod.mjs';
import { MORE } from './guides-more.mjs';
import { DEEP } from './guides-deep.mjs';
import { DEEP2 } from './guides-deep2.mjs';
import { MORE2 } from './guides-intent.mjs';
import { NEW_GUIDES, applyKeywordContent, SURE_FAQ } from './keyword-content.mjs';
import { SETTINGS } from './site-settings.mjs';
import { SAFER, shortDay, weekendSpan, homeCopy, tomorrowCopy, oddsCopy, safeCopy, weekendCopy, marketCopy, jackpotCopy, howWePickCopy, singleCopy, SINGLE_VS_ACCA, SINGLE_FAQ, yesterdayCopy, howCopy, africanCopy } from './page-copy.mjs';
import { buildNotes } from './notes.mjs';
import { addMenu } from './newmenu.mjs';
import { morePages } from './more-pages.mjs';
import { homeNotes } from './notes-pages.mjs';
GUIDES.push(...MORE, ...MORE2, ...NEW_GUIDES);
for (const g of GUIDES) { const d = DEEP[g.slug] || DEEP2[g.slug]; if (d) { g.body += d.body; g.faq = [...(g.faq || []), ...d.faq]; } }

// ---- "Learn more" boxes: every page links to the guides that explain what it shows (edit the lists below to change them) ----
const GUIDE_BY = Object.fromEntries(GUIDES.map((g) => [g.slug, g]));
const GENERIC_LEARN = ['how-to-read-football-form', 'over-under-goals-betting-explained', 'how-to-read-football-odds', 'betting-bankroll-and-staking'];
const DRAW_LINK = ['draw-predictions.html', 'Draw predictions', 'The games the market rates most likely to end level, and how draw picks have done.'];
const ACCA_LEARN = ['how-accumulator-bets-work', 'betting-bankroll-and-staking', 'how-to-add-our-slip-to-your-betting-app', 'value-betting-explained'];
const LEARN = {
  '1x2-predictions.html': ['how-to-read-football-odds', 'what-is-draw-no-bet', 'what-is-double-chance-bet', DRAW_LINK],
  'double-chance-predictions.html': ['what-is-double-chance-bet', 'what-is-draw-no-bet', 'how-to-read-football-odds', DRAW_LINK],
  'over-2-5-goals-predictions.html': ['over-under-goals-betting-explained', 'over-3-5-goals-explained', 'how-to-read-football-odds', 'value-betting-explained'],
  'over-1-5-goals-predictions.html': ['over-under-goals-betting-explained', 'over-3-5-goals-explained', 'how-accumulator-bets-work', 'value-betting-explained'],
  'btts-predictions.html': ['what-is-btts-gg-bet', 'over-under-goals-betting-explained', 'over-3-5-goals-explained', 'value-betting-explained'],
  '2-odds-predictions.html': ACCA_LEARN, '3-odds-predictions.html': ACCA_LEARN, '5-odds-predictions.html': ACCA_LEARN, '10-odds-predictions.html': ACCA_LEARN,
  'single-shot-predictions.html': ['single-bet-vs-accumulator', 'value-betting-explained', 'what-is-draw-no-bet', 'are-sure-odds-real'],
  'pick-of-the-day.html': ['what-is-a-banker-bet', 'are-sure-odds-real', 'betting-bankroll-and-staking', 'value-betting-explained'],
  'draw-predictions.html': ['what-is-draw-no-bet', 'what-is-double-chance-bet', 'over-under-goals-betting-explained', 'are-sure-odds-real'],
  'tools.html': ['how-to-read-football-odds', 'how-accumulator-bets-work', 'betting-bankroll-and-staking', 'value-betting-explained'],
  'accumulator-calculator.html': ['how-accumulator-bets-work', 'single-bet-vs-accumulator', 'betting-bankroll-and-staking'],
  'stake-size-calculator.html': ['betting-bankroll-and-staking', 'value-betting-explained', 'are-sure-odds-real'],
  'margin-remover-calculator.html': ['how-to-read-football-odds', 'value-betting-explained', 'are-sure-odds-real'],
  'asian-handicap-calculator.html': ['what-is-draw-no-bet', 'how-to-read-football-odds', 'value-betting-explained'],
  'kelly-staking-calculator.html': ['betting-bankroll-and-staking', 'value-betting-explained', 'are-sure-odds-real'],
  'odds-converter.html': ['how-to-read-football-odds', 'value-betting-explained', ['football-betting-glossary.html', 'Betting glossary', 'Plain-English meanings of the terms used on odds pages.']],
};
// guide pages link to three other guides each
const RELATED = {
  'how-to-read-football-odds': ['value-betting-explained', 'what-is-a-correct-score-bet', 'are-sure-odds-real'],
  'what-is-btts-gg-bet': ['over-under-goals-betting-explained', 'what-is-a-banker-bet', 'how-to-read-football-odds'],
  'what-is-double-chance-bet': ['what-is-draw-no-bet', DRAW_LINK, 'what-is-half-time-full-time-bet'],
  'how-accumulator-bets-work': ['single-bet-vs-accumulator', 'betting-bankroll-and-staking', 'what-is-a-banker-bet'],
  'betting-bankroll-and-staking': ['value-betting-explained', 'are-sure-odds-real', 'single-bet-vs-accumulator'],
  'how-to-add-our-slip-to-your-betting-app': ['how-accumulator-bets-work', 'betting-bankroll-and-staking', 'how-to-read-football-odds'],
  'what-is-a-banker-bet': ['how-accumulator-bets-work', 'are-sure-odds-real', 'betting-bankroll-and-staking'],
  'single-bet-vs-accumulator': ['how-accumulator-bets-work', 'betting-bankroll-and-staking', 'value-betting-explained'],
  'what-is-draw-no-bet': [DRAW_LINK, 'what-is-double-chance-bet', 'what-is-half-time-full-time-bet'],
  'over-under-goals-betting-explained': ['over-3-5-goals-explained', 'what-is-btts-gg-bet', 'value-betting-explained'],
  'value-betting-explained': ['how-to-read-football-odds', 'what-is-a-correct-score-bet', 'betting-bankroll-and-staking'],
  'are-sure-odds-real': ['value-betting-explained', 'single-bet-vs-accumulator', 'betting-bankroll-and-staking'],
  'what-is-a-correct-score-bet': ['what-is-half-time-full-time-bet', 'over-3-5-goals-explained', 'value-betting-explained'],
  'what-is-half-time-full-time-bet': ['what-is-a-correct-score-bet', 'what-is-draw-no-bet', 'how-to-read-football-odds'],
  'over-3-5-goals-explained': ['over-under-goals-betting-explained', 'what-is-btts-gg-bet', 'what-is-a-correct-score-bet'],
};
function learnHtml(file, o) {
  if (o.learn === false) return '';
  const slug = file.replace(/\.html$/, '');
  let L = o.learn || RELATED[slug] || LEARN[file];
  if (!L && (/^(prediction|team)-/.test(file) || LG.some((l) => l.slug + '-predictions.html' == file))) L = GENERIC_LEARN;
  if (!L) return '';
  const items = [];
  for (const x of L) {
    const it = Array.isArray(x) ? x : GUIDE_BY[x] ? [x + '.html', GUIDE_BY[x].h, GUIDE_BY[x].blurb] : null;
    if (it && it[0] != file && !items.some((y) => y[0] == it[0])) items.push(it);
  }
  if (!items.length) return '';
  return `<section class="learn" aria-label="Learn more"><h2>Learn more</h2><div class="learn-g">${items.slice(0, 4).map(([h, t, d]) => `<a href="${h}"><b>${esc(t)}</b><small>${esc(d)}</small></a>`).join('')}</div></section>`;
}
// optional extras in <head>: Search Console tag and a visit counter. Empty settings add nothing (see site-settings.mjs).
// A Search Console tag already sitting in the repo's index.html is kept on every rebuild, so the pages never wipe it out.
const KEEP_GSC = (() => { try { const t = fs.readFileSync('index.html', 'utf8').match(/<meta\s[^>]*name=["']google-site-verification["'][^>]*>/i)?.[0] || ''; return t.match(/content=["']([A-Za-z0-9_-]{10,120})["']/i)?.[1] || ''; } catch { return ''; } })();
const headExtra = () => ((SETTINGS.googleVerification || KEEP_GSC) ? `<meta name="google-site-verification" content="${esc(SETTINGS.googleVerification || KEEP_GSC)}">` : '')
  + (SETTINGS.adsenseClient ? `<meta name="google-adsense-account" content="${esc(SETTINGS.adsenseClient)}"><script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${esc(SETTINGS.adsenseClient)}" crossorigin="anonymous"></script>` : '')
  + (SETTINGS.goatcounter ? `<script data-goatcounter="https://${esc(SETTINGS.goatcounter)}.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>` : '')
  + (SETTINGS.plausibleDomain ? `<script defer data-domain="${esc(SETTINGS.plausibleDomain)}" src="https://plausible.io/js/script.js"></script>` : '');
try { setCrests(JSON.parse(fs.readFileSync('data/crests.json', 'utf8'))); } catch {}
let TABLES = {}; try { TABLES = JSON.parse(fs.readFileSync('data/tables.json', 'utf8')).tables || {}; } catch {}
// One name per club: the league tables say "Brighton Hove", the match feed says "Brighton & Hove Albion".
TABLES = JSON.parse(JSON.stringify(TABLES).replace(/"Brighton Hove"/g, '"Brighton & Hove Albion"'));
const HNAV = [['index.html', 'Today'], ['football-predictions-tomorrow.html', 'Tomorrow'], ['2-odds-predictions.html', 'Slips'], ['live.html', 'Live'], ['ai-betting-assistant.html', 'AI Picker'], ['leagues.html', 'Leagues'], ['guides.html', 'Guides'], ['notebook.html', 'Notebook']];
const NAV = [['index.html', 'Today'], ['football-predictions-tomorrow.html', 'Tomorrow'], ['ai-betting-assistant.html', 'AI Picker'], ['2-odds-predictions.html', '2 Odds'], ['3-odds-predictions.html', '3 Odds'], ['single-shot-predictions.html', 'Single shot'], ['1x2-predictions.html', '1X2'], ['over-2-5-goals-predictions.html', 'Goals'], ['btts-predictions.html', 'BTTS'], ['live.html', 'Live'], ['leagues.html', 'Leagues'], ['guides.html', 'Guides'], ['track-record.html', 'Track record']];
const SEL_LINKS = [['home-win-predictions.html', 'Home Win Predictions'], ['away-win-predictions.html', 'Away Win Predictions'], ['1x-double-chance-predictions.html', '1X Predictions'], ['x2-double-chance-predictions.html', 'X2 Predictions'], ['under-2-5-goals-predictions.html', 'Under 2.5 Goals'], ['over-3-5-goals-predictions.html', 'Over 3.5 Goals'], ['under-3-5-goals-predictions.html', 'Under 3.5 Goals'], ['both-teams-not-to-score-predictions.html', 'BTTS No Predictions']];

// ---- footer / contact icons (inline SVG, one colour, no external requests) ----
const svg = (p, f) => `<svg class="ic" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"${f ? ' fill="currentColor"' : ' fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"'}>${p}</svg>`;
const IC = {
  tg: svg('<path d="M21.9 4.1 2.8 11.4c-.9.4-.9 1.2-.2 1.4l4.9 1.5 1.9 5.8c.2.6.4.8.8.8.4 0 .6-.2.9-.5l2.3-2.2 4.8 3.5c.9.5 1.5.2 1.7-.8l3.2-15.1c.3-1.2-.4-1.8-1.2-1.4ZM9.2 13.8l9.3-5.9c.4-.3.8-.1.5.2l-7.6 6.9-.3 3.2-1.9-4.4Z"/>', 1),
  ch: svg('<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>'),
  wa: svg('<path d="M20 11.5a8 8 0 0 1-11.9 7L4 20l1.5-4A8 8 0 1 1 20 11.5z"/><path d="M9.200 8.800c.3 2.400 2.300 4.400 4.800 4.800l1.200-1.200-1.800-1-.8.8c-.9-.4-1.600-1.100-2-2l.8-.8-1-1.800z"/>'),
  em: svg('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7.500 8 5.500 8-5.500"/>'),
  tg2: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'),
  calc: svg('<rect x="5" y="3" width="14" height="18" rx="2.500"/><path d="M8 7h8M8 12h2M14 12h2M8 16h2M14 16h2"/>'),
  book: svg('<path d="M5 4h13a1 1 0 0 1 1 1v14H6a1 1 0 0 0-1 1z"/><path d="M5 20a1 1 0 0 1 1-1h13"/>'),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'),
  shield: svg('<path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z"/>'),
  lock: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  doc: svg('<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>'),
  cog: svg('<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100"/>'),
  live: svg('<circle cx="12" cy="12" r="3"/><path d="M6.300 6.300a8 8 0 0 0 0 11.400M17.700 6.300a8 8 0 0 1 0 11.400"/>'),
  age: `<span class="ic age" aria-hidden="true">18+</span>`,
};
const FGI = { 'Predictions': 'tg2', 'Odds & tools': 'calc', 'Guides & results': 'book', 'About': 'info' };
const AI = { 'about.html': 'info', 'how-it-works.html': 'cog', 'how-we-pick.html': 'tg2', 'contact.html': 'em', 'partner.html': 'ch', 'https://t.me/zurepicks': 'tg', 'responsible-gambling.html': 'shield', 'privacy.html': 'lock', 'terms.html': 'doc', 'disclaimer.html': 'info' };
const ext = (h) => /^https?:/.test(h) ? ' target="_blank" rel="noopener"' : '';
Object.assign(IC, {
  today: svg('<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M4 10h16"/><circle cx="12" cy="15" r="1.600" fill="currentColor"/>'),
  next: svg('<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M4 10h16M10 14.500l2.500 2-2.500 2"/>'),
  wknd: svg('<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M4 10h16M8 15h2M14 15h2"/>'),
  back: svg('<path d="M4 12a8 8 0 1 0 2.500-5.800L4 8.500"/><path d="M4 4v4.500h4.500M12 8v4.500l3 1.800"/>'),
  star: svg('<path d="m12 3.500 2.600 5.300 5.800.8-4.200 4.100 1 5.800L12 16.800l-5.200 2.700 1-5.800-4.200-4.100 5.800-.8z"/>'),
  trophy: svg('<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6M10 17h4"/>'),
  globe: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.500 2.600 3.500 5.600 3.500 9s-1 6.400-3.500 9c-2.500-2.600-3.500-5.600-3.500-9S9.500 5.600 12 3z"/>'),
  moon: svg('<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>'),
  ball: svg('<circle cx="12" cy="12" r="9"/><path d="m12 8 4 3-1.5 4.5h-5L8 11z"/>'),
  flag: svg('<path d="M6 21V4M6 5h11l-3 4 3 4H6"/>'),
  bolt: svg('<path d="M13 3 5 13.500h6L10 21l8-10.500h-6z"/>'),
});
// menu tile mark: a short text chip for markets and slips, an icon for the rest
const mark = (h) => {
  let m;
  if ((m = h.match(/^(\d+)-odds-/))) return '×' + m[1];
  if (/^single-shot/.test(h)) return '1×';
  if ((m = h.match(/^(over|under)-(\d)-(\d)-goals/))) return (m[1] == 'over' ? 'O' : 'U') + m[2] + '.' + m[3];
  if (/^both-teams-not|^btts-no/.test(h)) return 'NG';
  if (/^btts/.test(h)) return 'GG';
  if (/^1x2/.test(h)) return '1X2';
  if (/^draw/.test(h)) return 'X';
  if (/^home-win/.test(h)) return '1';
  if (/^away-win/.test(h)) return '2';
  if (/^1x-double/.test(h)) return '1X';
  if (/^x2-double/.test(h)) return 'X2';
  if (/^double-chance/.test(h)) return 'DC';
  return '';
};
const MI = { './': 'today', 'index.html': 'today', 'football-predictions-tomorrow.html': 'next', 'football-predictions-weekend.html': 'wknd', 'football-predictions-yesterday.html': 'back', 'safest-football-tips-today.html': 'bolt', 'pick-of-the-day.html': 'star', 'jackpot-predictions.html': 'trophy', 'african-football-predictions.html': 'globe', 'midweek-predictions.html': 'today', 'late-night-games.html': 'moon', 'football-winning-streaks.html': 'trophy', 'team-scoring-streaks.html': 'ball', 'corners-predictions.html': 'flag' };
const tile = (h, x) => { const m = mark(h); return `<a href="${h}"><i class="mk${m ? '' : ' mi'}" aria-hidden="true">${m || IC[MI[h]] || IC.doc}</i><span>${x}</span></a>`; };

const footerHtml = () => `<footer class="site f2"><div class="w"><div class="ftop"><div class="fbrand"><a class="logo" href="index.html"><span class="wm">Zure<b>Pick</b></span></a><p>Free football predictions, tips and ready-made slips.</p></div><div class="fcon" aria-label="Contact ZurePick"><a href="contact.html" aria-label="Email ZurePick" title="Email">${IC.em}<span>Email</span></a><a href="https://t.me/Aiam_B" target="_blank" rel="noopener" aria-label="Message us on Telegram" title="Telegram">${IC.tg}<span>Telegram</span></a><a href="https://t.me/zurepicks" target="_blank" rel="noopener" aria-label="Join the Telegram channel" title="Channel">${IC.ch}<span>Channel</span></a><a href="https://wa.me/2347026294759?text=Hi%20ZurePick" target="_blank" rel="noopener" aria-label="Message us on WhatsApp" title="WhatsApp">${IC.wa}<span>WhatsApp</span></a></div></div><div class="fgs">${FOOT.filter((g) => g[0] != 'Markets').map(([t, l]) => `<details class="fgp" open><summary>${IC[FGI[t]] || ''}<b>${t}</b></summary><div>${l.map(([h, x]) => `<a href="${h}"${ext(h)}>${t == 'About' && AI[h] ? IC[AI[h]] : ''}${x}</a>`).join('')}</div></details>`).join('')}</div><div class="fxs">${FOOT.filter((g) => g[0] == 'Markets').map(([t, l]) => `<details class="fx"><summary>${IC.doc}<b>All bet types</b></summary><div>${l.map(([h, x]) => `<a href="${h}">${x}</a>`).join('')}</div></details>`).join('')}<details class="fx"><summary>${IC.live}<b>All leagues</b></summary><div>${LG.map((l) => `<a href="${l.slug}-predictions.html">${l.name}</a>`).join('')}</div></details></div><div class="fbot"><p class="fine">${IC.age}<span><b>18+ only.</b> Percentages are estimates worked out from bookmaker odds, not guarantees, and no pick is a “sure” win. Only stake what you can afford to lose and check that betting is legal where you live. <a href="responsible-gambling.html">Get help</a>.</span></p><p class="fine">© 2026 ZurePick · Times shown in WAT (Africa/Lagos)</p></div></div><nav class="zbar" aria-label="Quick links"><a href="./"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/></svg>Home</a><a href="football-predictions-today.html"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/></svg>Tips</a><a href="2-odds-predictions.html"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 2h14v20l-3-2-2 2-2-2-2 2-2-2-3 2zM8 7v2h8V7zm0 5v2h8v-2z"/></svg>Slip</a><a href="football-predictions-yesterday.html"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v5a6 6 0 0 1-5 6v4h4v3H7v-3h4v-4a6 6 0 0 1-5-6z"/></svg>Results</a><button type="button" onclick="event.stopPropagation();var m=document.querySelector('header .mm');m.open=!m.open"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z"/></svg>More</button></nav></footer>
<script>(function(){if(matchMedia('(max-width:899px)').matches)document.querySelectorAll('footer.f2 .fgp').forEach(function(d){d.open=false})})()</script>`;

const FOOT = [
  ['Predictions', [['live.html', 'Live scores & results'], ['index.html', 'Predictions today'], ['football-predictions-tomorrow.html', 'Predictions tomorrow'], ['football-predictions-weekend.html', 'Weekend predictions'], ['midweek-predictions.html', 'Midweek predictions'], ['late-night-games.html', 'Late night predictions'], ['football-winning-streaks.html', 'Winning streaks'], ['team-scoring-streaks.html', 'Scoring streaks'], ['corners-predictions.html', 'Corner predictions'], ['football-predictions-yesterday.html', 'Yesterday’s results'], ['safest-football-tips-today.html', 'Strongest tips today'], ['pick-of-the-day.html', 'Banker of the day'], ['jackpot-predictions.html', 'Jackpot predictions'], ['african-football-predictions.html', 'African football'], ['ai-betting-assistant.html', 'Slip builder'], ['how-to-use-slip-builder.html', 'Slip builder guide']]],
  ['Odds & tools', [['2-odds-predictions.html', '2 odds accumulator'], ['3-odds-predictions.html', '3 odds accumulator'], ['5-odds-predictions.html', '5 odds accumulator'], ['10-odds-predictions.html', '10 odds accumulator'], ['single-shot-predictions.html', 'Single bet prediction'], ['odds-converter.html', 'Odds converter'], ['accumulator-calculator.html', 'Accumulator calculator'], ['stake-size-calculator.html', 'Stake size calculator'], ['asian-handicap-calculator.html', 'Asian handicap calculator'], ['margin-remover-calculator.html', 'Margin remover'], ['kelly-staking-calculator.html', 'Kelly calculator'], ['tools.html', 'All odds tools']]],
  ['Guides & results', [['past-predictions.html', 'Past predictions'], ['guides.html', 'Betting guides'], ['match-day-notes.html', 'Match Day Notes'], ['notebook.html', 'The Notebook'], ['how-to-read-football-odds.html', 'How to read odds'], ['football-betting-glossary.html', 'Betting glossary'], ['are-sure-odds-real.html', 'Are sure odds real?'], ['single-bet-vs-accumulator.html', 'Single vs accumulator'], ['over-3-5-goals-explained.html', 'Over/Under 3.5 explained'], ['pick-of-the-day.html', 'Pick of the day record'], ['weekly-review.html', 'Weekly review'], ['archive.html', 'Results archive'], ['track-record.html', 'Track record']]],
  ['Markets', [...Object.values(MKT).map((x) => [x[0], x[1]]), ['draw-predictions.html', 'Draw Predictions'], ...SEL_LINKS]],
  ['About', [['about.html', 'About ZurePick'], ['how-it-works.html', 'How it works'], ['how-we-pick.html', 'How we pick'], ['contact.html', 'Contact us'], ['partner.html', 'Advertise & partner'], ['https://t.me/zurepicks', 'Telegram channel'], ['responsible-gambling.html', 'Responsible gambling'], ['privacy.html', 'Privacy policy'], ['terms.html', 'Terms of use'], ['disclaimer.html', 'Disclaimer']]],
];

// Header dropdown: bet types only, grouped.
const menuHtml = () => {
  const mk = FOOT.find((g) => g[0] == 'Markets')[1];
  const G = [['Match result', /^(1x2|home-win|away-win|draw)-/], ['Double chance', /double-chance/], ['Goals', /(over|under)-.*goals/], ['Both teams to score', /(both-teams|btts)/]];
  const used = new Set();
  const sec = ([t, re]) => { const l = mk.filter(([h]) => re.test(h) && !used.has(h)); l.forEach(([h]) => used.add(h)); return l.length ? `<section class="mms"><h3>${t}</h3><div class="mmc2">${l.map(([h, x]) => tile(h, x.replace(/ Predictions$/, '').replace(/ Goals$/, ' goals'))).join('')}</div></section>` : ''; };
  const rest = mk.filter(([h]) => !used.has(h) && !G.some(([, re]) => re.test(h)));
  const pre = (t, l) => `<section class="mms"><h3>${t}</h3><div class="mmc2">${l.map(([h, x]) => tile(h, x)).join('')}</div></section>`;
  const SL = pre('Slips', [['2-odds-predictions.html', '2 odds accumulator'], ['3-odds-predictions.html', '3 odds accumulator'], ['5-odds-predictions.html', '5 odds accumulator'], ['10-odds-predictions.html', '10 odds accumulator'], ['single-shot-predictions.html', 'Single bet today']]);
  const BS = pre('Popular today', [['index.html', 'All predictions today'], ['football-predictions-tomorrow.html', 'Predictions tomorrow'], ['football-predictions-weekend.html', 'Weekend predictions'], ['football-predictions-yesterday.html', 'Yesterday’s results'], ['safest-football-tips-today.html', 'Strongest tips today'], ['pick-of-the-day.html', 'Banker of the day'], ['jackpot-predictions.html', 'Jackpot predictions'], ['african-football-predictions.html', 'African football']]);
  return `<div class="mmw bt"><p class="mmh"><b>Categories</b><span>Pick a market to see its tips</span></p>${SL}${BS}${G.map(sec).join('')}${rest.length ? `<section class="mms"><h3>More</h3><div class="mmc2">${rest.map(([h, x]) => tile(h, x.replace(/ Predictions$/, ''))).join('')}</div></section>` : ''}</div>`;
};
const BETTYPES = `<details class="bt"><summary>Categories</summary><div class="btp">${FOOT.filter((g) => ['Odds & tools', 'Markets'].includes(g[0])).map(([t, l]) => `<div><h3>${t}</h3>${l.map(([h, x]) => `<a href="${h}">${x}</a>`).join('')}</div>`).join('')}</div></details>`;
const FAV = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cdefs%3E%3ClinearGradient id='zg' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%23ff8a3d'/%3E%3Cstop offset='1' stop-color='%23f2400c'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='64' height='64' rx='17' fill='url(%23zg)'/%3E%3Cpath d='M15.5 13H49Q52.5 13 50.2 15.8L41.500 25.500Q38.500 21 32 21H15.5Q13 21 13 18.500V15.500Q13 13 15.500 13Z' fill='%23fff'/%3E%3Cpath d='M48.500 51H15Q11.500 51 13.800 48.200L22.500 38.500Q25.500 43 32 43H48.500Q51 43 51 45.500V48.500Q51 51 48.500 51Z' fill='%23fff'/%3E%3Ccircle cx='32' cy='32' r='8' fill='%23140f0c'/%3E%3Cpath d='M32.00 28.40 L35.42 30.89 L34.12 34.91 L29.88 34.91 L28.58 30.89Z' fill='%23fff'/%3E%3Cpath d='M32.00 28.60L32.00 24.00M35.23 30.95L39.61 29.53M34.00 34.75L36.70 38.47M30.00 34.75L27.30 38.47M28.77 30.95L24.39 29.53' stroke='%23fff' stroke-width='1.2'/%3E%3C/svg%3E";

// Hero banner: uses assets/hero.(webp|png|jpg) if you add one (e.g. made in Flow AI); otherwise a built-in illustration.
const heroImg = ['webp', 'png', 'jpg'].map((e) => 'assets/hero.' + e).find((f) => fs.existsSync(f));
const banner = (n, hit) => heroImg ? `<div class="bn photo"><img src="${heroImg}" alt="Footballers ready for kick-off" width="560" height="380" fetchpriority="high"><span class="bc a"><small>Picks today</small><b id="bn-n">${n}</b></span><span class="bc b"><small>Won · 30 days</small><b id="bn-h">${hit == null ? '–' : hit + '%'}</b></span></div>` : `<div class="bn" aria-hidden="true"><svg viewBox="0 0 520 400" role="img"><defs><linearGradient id="gb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#17202f"/><stop offset="1" stop-color="#0a0f19"/></linearGradient><linearGradient id="gg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffc2a3"/><stop offset=".5" stop-color="#ff6a2b"/><stop offset="1" stop-color="#e04e12"/></linearGradient><radialGradient id="gl" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff6a2b" stop-opacity=".35"/><stop offset="1" stop-color="#ff6a2b" stop-opacity="0"/></radialGradient></defs>
<rect x="24" y="30" width="472" height="340" rx="30" fill="url(#gb)" stroke="#ff6a2b" stroke-opacity=".35"/><circle cx="260" cy="200" r="170" fill="url(#gl)"/><g fill="none" stroke="#ff6a2b" stroke-opacity=".55" stroke-width="2"><rect x="48" y="54" width="424" height="292" rx="12"/><path d="M260 54v292"/><circle cx="260" cy="200" r="56"/><rect x="48" y="128" width="74" height="144"/><rect x="398" y="128" width="74" height="144"/><path d="M48 168h28v64H48M472 168h-28v64h28" stroke-opacity=".35"/></g>
<circle cx="260" cy="200" r="22" fill="url(#gg)"/><path d="M260 186l11 8-4 13h-14l-4-13z" fill="#031a10"/>
<g font-family="ui-sans-serif,Arial" font-weight="800"><rect x="62" y="68" width="132" height="62" rx="16" fill="#0a0f19" fill-opacity=".92" stroke="#ff6a2b" stroke-opacity=".5"/><text x="128" y="92" font-size="10.5" text-anchor="middle" fill="#9aa3b5" letter-spacing="1.2">PICKS TODAY</text><text id="bn-n" x="128" y="119" font-size="26" text-anchor="middle" fill="#ffc2a3">${n}</text>
<rect x="326" y="270" width="132" height="62" rx="16" fill="#0a0f19" fill-opacity=".92" stroke="#33d98e" stroke-opacity=".6"/><text x="392" y="294" font-size="10.5" text-anchor="middle" fill="#9aa3b5" letter-spacing="1.2">WON · 30 DAYS</text><text id="bn-h" x="392" y="321" font-size="26" text-anchor="middle" fill="#33d98e">${hit == null ? '–' : hit + '%'}</text></g></svg></div>`;
const leagueBoardHtml = (b) => `<div class="bar"><div class="scr" id="mkts" aria-label="Choose a market"></div></div>
<div class="tools"><input type="search" id="q" placeholder="Search a team" aria-label="Search a team"></div>
<p id="status" role="status">Recent results and the next three days of fixtures</p>
<div id="board" data-mode="league" data-mk="${b.k}" data-lgspec="${esc(JSON.stringify(b.spec))}">${fixturesByDay(b.ms, b.k, leagueTest(b.spec), { empty: b.spec.name + ' has no games in the last or next three days in our data. This usually means an international break.' })}</div>
<script type="application/json" id="lgpast">${JSON.stringify(b.ms.filter(settled)).replace(/</g, '\\u003c')}</script>
<div id="slip" hidden><span><b id="slipn"></b> · <b id="slipo"></b> · <b id="slipp"></b></span><button type="button" id="slips">Share</button><button type="button" id="slipx">Copy slip</button><button type="button" id="slipc">Clear</button></div>`;
const PAGES = [], ldj = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const faqHtml = (q) => `<section class="faq" aria-labelledby="faq-h"><h2 id="faq-h">Frequently asked questions</h2><div class="faq-g">${q.map(([a, b]) => `<div class="faq-i"><h3>${esc(a)}</h3><p>${esc(b)}</p></div>`).join('')}</div></section>`;

// ---- SEO helpers: titles that fit a results page, honest dates, author byline ----
const dec = (v) => String(v ?? '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const BRAND = /\s*[|–-]\s*ZurePick\s*$/;
function fitTitle(t) {
  let s = dec(t).replace(/\s+/g, ' ').trim();
  if (s.length <= 60) return s;
  const bare = s.replace(BRAND, '');          // the brand is already in og:site_name and the WebSite markup
  if (bare.length <= 60) return bare;
  const cut = bare.slice(0, 59), i = Math.max(cut.lastIndexOf(':'), cut.lastIndexOf(' – '), cut.lastIndexOf(' | '), cut.lastIndexOf(' ('));
  let out = (i > 30 ? cut.slice(0, i) : cut.slice(0, cut.lastIndexOf(' '))).replace(/[\s,:;(–-]+$/, '');
  // never end on a dangling word like "to", "with" or "&"
  for (let k = 0; k < 4; k++) out = out.replace(/\s+(&|and|or|to|with|for|in|of|on|the|a|an|vs|by|at|from)$/i, '').replace(/[\s,:;(–-]+$/, '');
  return out;
}
function fitDesc(d) {
  const s = dec(d).replace(/\s+/g, ' ').trim();
  if (s.length <= 158) return s;
  const cut = s.slice(0, 157), i = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; '));
  return i > 90 ? cut.slice(0, i + 1) : cut.slice(0, cut.lastIndexOf(' ')).replace(/[\s,:;–-]+$/, '') + '…';
}
// Pages that do not change with the data keep a fixed "last updated" date, so Google can trust the sitemap.
const CONTENT_DATE = SETTINGS.contentUpdated || '2026-11-13';
const EVERGREEN = new Set([...GUIDES.map((g) => g.slug + '.html'), 'about.html', 'how-it-works.html', 'contact.html', 'partner.html', 'privacy.html', 'terms.html', 'disclaimer.html', 'responsible-gambling.html', 'football-betting-glossary.html', 'tools.html', 'odds-converter.html', 'accumulator-calculator.html', 'stake-size-calculator.html', 'ai-betting-assistant.html', 'guides.html']);
const MODS = {};
// Fixed pages revised after CONTENT_DATE. Add a line only when the writing on that page really changes.
const REVISED = { 'over-3-5-goals-explained.html': '2026-11-29', 'how-it-works.html': '2026-11-29' };
const FIXED_TOOLS = ['margin-remover-calculator.html', 'asian-handicap-calculator.html', 'kelly-staking-calculator.html'];
const ORG = () => ({ '@type': 'Organization', '@id': SITE + '/#org', name: 'ZurePick', url: SITE + '/', logo: { '@type': 'ImageObject', url: SITE + '/icon-512.png', width: 512, height: 512 }, sameAs: ['https://t.me/zurepicks'], ...(SETTINGS.ownerName ? { founder: { '@type': 'Person', name: SETTINGS.ownerName } } : {}) });
const longDate = (iso) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso + 'T12:00:00Z'));
const INTRO = { '1x2': 'These are the sides we back to take it.', 'home-win': 'Home crowd, home pitch. These are the hosts we fancy.', 'away-win': 'Some sides travel well. Here are the visitors we like.', 'double-chance': 'Two ways to stay in the game.', 'over-1-5-goals': 'For those who come to see the net shake.', 'over-2-5-goals': 'Open games for people who love goals at both ends.', 'under-2-5-goals': 'Tight games, patient fans. These are for you.', 'both-teams-to-score': 'Two sides that like to trade blows.', 'both-teams-not-to-score': 'One side shuts the door. Here is where we see it.', jackpot: 'A long coupon for the dreamers. Most will miss, so play small.', tools: 'Do your sums before you play. We’ve put the handy ones in one place.', guides: 'New to a market or just curious? Pull up a chair and we’ll walk through it.' };
const welcome = (file, o) => {
  const own = introFor(file);
  if (own) return `<p class="lead">${own}</p>`;
  const key = file.replace(/(-predictions)?\.html$/, '');
  const mark = /^(privacy|terms|disclaimer|responsible-gambling|cookie-policy)\.html$/.test(file) ? 'rules' : /^(about|contact)\.html$/.test(file) ? 'club' : '';
  if (mark) return `<p class="lead">${o.lead}</p><i class="pg-${mark}"></i>`;
  if (INTRO[key]) return `<p class="lead">${INTRO[key]}</p>`;
  const w = file.startsWith('prediction-') ? 'Our call comes first, then the story behind it: form, past meetings and the other ways to play.'
    : /class="lgo/.test(o.h1) ? 'Settle in with this league: who plays next, how the table looks and where we lean.' : '';
  return w ? `<p class="lead">${w}</p><p class="lead lead2">${String(o.lead).replace(/ The market rates it [\d% /]+\./, '')}</p>` : `<p class="lead">${o.lead}</p>`;
};
const bylineHtml = (day = CONTENT_DATE) => `<p class="by">Written by <a href="about.html">${esc(SETTINGS.ownerName || 'the ZurePick team')}</a>${SETTINGS.ownerRole ? `, ${esc(SETTINGS.ownerRole.toLowerCase())}` : ''} · Reviewed ${longDate(day)}</p>`;

function page(file, o) {
  const own = introFor(file);
  if (own) o = { ...o, desc: describe(own) };
  if (longFor(file) || careFor(file)) o = { ...o, body: (o.body || '') + longFor(file) + careFor(file) };
  // Dated archive pages go stale like match pages: keep them crawlable but out of the index and the sitemap.
  if (/^(predictions|weekly-review|week-in-review)-\d{4}-\d\d-\d\d\.html$/.test(file)) o = { ...o, noindex: true };
  o = applyKeywordContent(file, o); // keyword sections + FAQs from keyword-content.mjs (skips noindex pages)
  if (SURE_FAQ[file] && !o.noindex) o = { ...o, faq: [...(o.faq || []), ...SURE_FAQ[file].filter(([q]) => !(o.faq || []).some(([x]) => x == q))] }; // honest answers for the "sure pick" searches
  const url = SITE + '/' + (file == 'index.html' ? '' : file), canon = o.canon ? SITE + '/' + (o.canon == 'index.html' ? '' : o.canon) : url;
  const crumbs = [['Home', SITE + '/'], ...(file == 'index.html' ? [] : [[String(o.crumb || o.h1).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&'), url]])];
  const evergreen = EVERGREEN.has(file), revised = REVISED[file] || CONTENT_DATE, modDay = o.mod || (evergreen || FIXED_TOOLS.includes(file) ? revised : dstr(0));
  if (!o.noindex) MODS[file] = modDay;
  const T = fitTitle(o.title), D = fitDesc(o.desc);
  const ld = [{ '@context': 'https://schema.org', '@type': 'WebSite', '@id': SITE + '/#site', name: 'ZurePick', url: SITE + '/', inLanguage: 'en', publisher: ORG() }, { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c[0], item: c[1] })) }];
  ld.push({ '@context': 'https://schema.org', '@type': o.article ? 'Article' : 'WebPage', ...(o.article ? { headline: T, author: SETTINGS.ownerName ? { '@type': 'Person', name: SETTINGS.ownerName, url: SITE + '/about.html' } : { '@type': 'Organization', name: 'ZurePick' }, publisher: { '@id': SITE + '/#org' }, mainEntityOfPage: url } : { name: T, isPartOf: { '@id': SITE + '/#site' } }), description: D, url: canon, inLanguage: 'en', dateModified: modDay });
  if (o.ld) ld.push(...o.ld.map((x) => ({ '@context': 'https://schema.org', ...x })));
  if (o.board && o.board.mode != 'league' && !o.noindex) { const L = (o.board.ms || []).filter((m) => PV.map?.[m.id]).slice(0, 15); if (L.length > 2) ld.push({ '@context': 'https://schema.org', '@type': 'ItemList', name: T, numberOfItems: L.length, itemListElement: L.map((m, i) => ({ '@type': 'ListItem', position: i + 1, name: `${m.h} vs ${m.a}`, url: SITE + '/' + PV.map[m.id] })) }); }
  if (o.faq) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: o.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
  const b = o.board;
  const boardHtml = !b ? '' : b.mode == 'league' ? leagueBoardHtml(b) : `<div class="bar"><div class="scr" id="days" aria-label="Choose a day"></div><div class="scr" id="mkts" aria-label="Choose a market"></div></div>
<div class="tools tmain"><input type="search" id="q" placeholder="Search team or league" aria-label="Search team or league"><select id="min" aria-label="Pick quality"><option value="">Published picks</option><option value="70">Strong only (70%+)</option><option value="80">Very strong (80%+)</option><option value="0">Show all picks</option><option value="all">All games (even without a tip)</option></select></div>
<p id="status" role="status">Loaded from the latest data snapshot.</p>
<div id="board" data-mk="${b.k}" data-sel="${b.sel ?? ''}" data-off="${b.off}" data-lg="${b.lg || ''}" data-hit="${HIT(b.k) ? [HIT(b.k).r, HIT(b.k).w, HIT(b.k).n].join('|') : ''}">${board(b.ms, b.k, { lg: b.lg, max: 100, sel: b.sel })}</div>
<div id="slip" hidden><span><b id="slipn"></b> · <b id="slipo"></b> · <b id="slipp"></b></span><button type="button" id="slips">Share</button><button type="button" id="slipx">Copy slip</button><button type="button" id="slipc">Clear</button></div>`;
  const topHtml = '';
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${esc(T)}</title><meta name="description" content="${esc(D)}"><meta name="author" content="${esc(SETTINGS.ownerName || 'ZurePick')}"><link rel="canonical" href="${canon}"><meta name="robots" content="${o.noindex ? 'noindex, follow' : 'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1'}"><link rel="alternate" hreflang="en" href="${canon}"><link rel="alternate" hreflang="x-default" href="${canon}"><meta property="og:title" content="${esc(T)}"><meta property="og:description" content="${esc(D)}"><meta property="og:type" content="${o.article ? 'article' : 'website'}"><meta property="og:locale" content="en_GB"><meta property="og:url" content="${canon}"><meta property="og:site_name" content="ZurePick"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(T)}"><meta name="twitter:description" content="${esc(D)}"><meta property="og:image" content="${SITE}/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="ZurePick: free football predictions, odds and results"><meta name="twitter:image" content="${SITE}/og.png"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Onest:wght@400..800&family=Unbounded:wght@600;700;800&display=swap"><link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="/icon-192.png"><link rel="icon" href="/favicon.ico" sizes="48x48"><meta name="theme-color" content="#080e0c"><link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png"><script type="importmap">{"imports":{"./render.js":"./render.js?v=${BUILD}","./teams.js":"./teams.js?v=${BUILD}","./manual.mjs":"./manual.mjs?v=${BUILD}","./overrides.mjs":"./overrides.mjs?v=${BUILD}"}}</script><link rel="stylesheet" href="np.css?v=${BUILD}"><script src="xmas.js?v=${BUILD}" defer></script>
<script defer src="zp-fx.js?v=${BUILD}"></script>${headExtra()}${ld.map(ldj).join('')}</head><body>${bannerHtml()}
<a class="skip" href="#main">Skip to content</a>
<script>(function(){var t;try{t=localStorage.zpTheme}catch(e){}document.documentElement.dataset.theme=t||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light')})()</script><header class=\"nh\"><a class=\"logo\" href=\"index.html\">ZurePick</a><button aria-label=\"Light or dark\" class=\"ib\" type=\"button\" onclick=\"var r=document.documentElement;r.dataset.theme=r.dataset.theme=='dark'?'light':'dark';try{localStorage.zpTheme=r.dataset.theme}catch(e){}\">◐</button><a aria-label=\"Telegram\" class=\"ib\" href=\"https://t.me/zurepicks\" target=\"_blank\" rel=\"noopener\"><svg fill=\"currentColor\" viewBox=\"0 0 24 24\"><path d=\"M21 4 3 11l5 2 2 6 3-4 5 4z\"></path></svg></a><details class=\"mm\"><summary aria-label=\"Menu\" class=\"ib\">☰</summary><nav><div><small>Slips</small><a href=\"2-odds-predictions.html\">2 odds</a><a href=\"3-odds-predictions.html\">3 odds</a><a href=\"5-odds-predictions.html\">5 odds</a><a href=\"10-odds-predictions.html\">10 odds</a><a href=\"single-shot-predictions.html\">Single shot</a></div><div><small>Days</small><a href=\"index.html\">Today</a><a href=\"football-predictions-tomorrow.html\">Tomorrow</a><a href=\"football-predictions-weekend.html\">Weekend</a><a href=\"football-predictions-yesterday.html\">Yesterday</a></div><div><small>Picks</small><a href=\"pick-of-the-day.html\">Banker</a><a href=\"safest-football-tips-today.html\">Safest tips</a><a href=\"over-2-5-goals-predictions.html\">Over 2.5</a><a href=\"draw-predictions.html\">Draws</a></div><div><small>Site</small><a href=\"live.html\">Live scores</a><a href=\"past-predictions.html\">Past predictions</a><a href=\"guides.html\">Guides</a><a href=\"about.html\">About</a><a href=\"contact.html\">Contact</a></div></nav></details></header>
<div class="tick" id="tick" hidden aria-label="Live scores and next kick-offs"><a class="tk-l" id="tkl" href="live.html">Live</a><div class="tk-w"><div class="tk-r" id="tickr"></div></div></div>
<main class="w${o.top ? ' dayp' : ''} hb" id="main">${file == 'index.html' ? '' : `<p class="crumbs">${crumbs.map((c, i) => i < crumbs.length - 1 ? `<a href="${c[1]}">${esc(c[0])}</a> › ` : esc(c[0])).join('')}</p>`}
<section class="hero${o.art ? ' art' : ''}"><div class="ht">${o.eyebrow ? `<p class="eyebrow">${o.eyebrow}</p>` : ''}<h1>${String(o.h1).replace(/(<i class="lgo[^"]*ph"[^>]*)>([^<]*)<\/i>/, '$1 data-t="$2" aria-hidden="true"></i>')}</h1>${welcome(file, o)}${o.byline === false ? '' : (o.byline || (evergreen && !/^(guides|tools|partner|contact|privacy|terms|disclaimer|responsible-gambling|odds-converter|accumulator-calculator|stake-size-calculator|ai-betting-assistant)\.html$/.test(file))) ? bylineHtml(revised) : ''}${o.cta ? `<div class="cta2"><a class="mega" href="#top"><span class="mt"><b>Get today’s slips</b><small>Ready-made 2, 3 &amp; 5 odds</small></span><span class="arr">→</span></a><a class="btn" href="ai-betting-assistant.html">Ask the AI assistant</a></div>` : ''}${b ? `<div class="kp" id="kp">${b.mode == 'league' ? statsHtml(b.ms.filter(leagueTest(b.spec)), null, 'Games listed') : statsHtml(visible(b.ms, b.k, { lg: b.lg, sel: b.sel }), HIT(b.k))}</div>` : o.kp ? `<div class="kp">${o.kp.map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('')}</div>` : ''}</div>${o.art ? `<aside class="hv">${PV.potdHero?.() || banner(visible(b.ms, b.k, { lg: b.lg }).length, HIT(b.k)?.r ?? null)}</aside>` : ''}</section>
${file == 'index.html' ? HBAN + (PV.potdHero?.() || '') + HFILT : ''}${o.pre || ''}${topHtml}${boardHtml}${o.body || ''}${o.faq ? faqHtml(o.faq) : ''}${o.copy ? SAFER : ''}${learnHtml(file, o)}
</main>
${footerHtml()}

<script>document.addEventListener('click',function(e){document.querySelectorAll('details.bt[open],details.mm[open]').forEach(function(d){if(!d.contains(e.target))d.open=false})})</script>
${o.scripts || ''}<script type="module" src="ticker.js?v=${BUILD}"></script>${b ? '<script defer src="api-config.js"></script><script type="module" src="app.js?v=' + BUILD + '"></script>' : ''}${o.cta ? `<script>(()=>{const e=document.getElementById('aiType');if(!e||matchMedia('(prefers-reduced-motion:reduce)').matches)return;const P=['Build me a 3 odds slip for tomorrow','2 odds, today’s games only','Shuffle me something bolder','Is there a safe-ish 5 odds today?'];let i=0,j=0,d=0;(function t(){const s=P[i];j+=d?-1:1;e.textContent=s.slice(0,j);let w=d?24:46;if(!d&&j===s.length){d=1;w=1500}else if(d&&j===0){d=0;i=(i+1)%P.length;w=380}setTimeout(t,w)})()})();</script>` : ''}</body></html>`;
  fs.writeFileSync(file, addMenu(html, FOOT).replace(/href="index\.html"/g, 'href="./"')); BUILT.add(file); if (!o.noindex && (!/^prediction-/.test(file) || APPROVED_MATCH_PAGES.has(file))) PAGES.push(file);
}

let PV = { linksFor: () => '', featured: () => '', write() {} };
const HIT = (k) => { const r = rate(k, 30, MIN[k], 101); return r.n ? r : null; }, R30 = rate('o'), snapFor = (o) => snaps[dstr(o)] || [];
PV = makePreviews({ page, snaps, TABLES, LG, leagueTest, dstr, TZ, SITE, RES });
setPreviews(PV.map);
const kpFor = (ms, k) => [[ms.length || '–', 'Fixtures'], [ms.filter((m) => m[k]).length || '–', 'With odds'], [R30.r == null ? '–' : R30.r + '%', 'Favourite hit rate, 30 days']];
const faqCommon = [
  ['What are 2 odds, 3 odds and 5 odds tips?', 'They’re ready-made accumulator slips. We pick the strongest games of the day and combine them so the total odds land near 2, 3 or 5. Each slip shows its total odds and combined chance, and one tap adds the lot to your bet slip.'],
  ['Are these football predictions really free?', 'Yes. Every pick, odds table and result is free, and you never need to sign up.'],
  ['Where do the picks come from?', 'From the bookmakers’ own prices. We strip out their margin and back the outcome they rate most likely. The percentage is that market-implied chance. It isn’t a secret formula and it isn’t a guarantee.'],
  ['Why do some games have no pick?', 'Because a coin flip isn’t a tip. We only publish picks at 60% or more for 1X2, over/under 2.5 and BTTS, and 75% or more for double chance and over 1.5. In our tracked results, picks below that lost far more often, so we leave them out.'],
  ['What does the percentage mean?', 'A 70% pick is one the market rates at roughly 70%, so it still loses about three times in ten. Treat it as a gauge of how one-sided a match looks, not a promise.'],
  ['Are there sure odds or banker tips?', 'There are strong picks, but no sure ones. Football is built to surprise people. The strongest picks here are the ones the market rates highest, and every result is on the track record page for you to judge.'],
  ['What does BTTS or GG mean?', 'BTTS (also called GG) means both teams to score. It wins when each side finds the net at least once, whatever the final result. A 1-1 draw and a 4-3 win both count.'],
];
// Home / today
// Home page banner: a ball curling into the net. Sits behind the header and stops at the match list (CSS: .hb .hban).
const HBAN = `<div class="hban" aria-hidden="true"><svg viewBox="0 0 1200 520" preserveAspectRatio="xMaxYMin slice" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="nt" width="26" height="26" patternUnits="userSpaceOnUse"><path d="M26 0V26M0 26H26" fill="none" stroke="currentColor" stroke-opacity=".28" stroke-width="1.2"/></pattern></defs><path d="M560 392H1180" stroke="currentColor" stroke-opacity=".35" stroke-width="2"/><path d="M650 150L700 120H1080L1130 150" fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="2"/><rect x="650" y="150" width="480" height="242" fill="url(#nt)"/><path d="M650 150H1130M650 150L700 120H1080L1130 150M700 120V392M1080 120V392M650 392V150M1130 150V392" fill="none" stroke="currentColor" stroke-opacity=".85" stroke-width="5" stroke-linejoin="round"/><path d="M700 120L650 150M1080 120L1130 150" stroke="currentColor" stroke-opacity=".5" stroke-width="2"/><path d="M80 470C300 440 560 380 860 258" fill="none" stroke="currentColor" stroke-opacity=".45" stroke-width="2.5" stroke-dasharray="8 10" stroke-linecap="round"/><g transform="translate(884 236) rotate(-18)"><circle r="26" fill="#f2fff8" fill-opacity=".92"/><path d="M0-11 10.5-3.4 6.5 8.9h-13L-10.5-3.4z" fill="#0b1f17"/><path d="M0-11V-26M10.5-3.4 25-8M6.5 8.9 16 22M-6.5 8.9-16 22M-10.5-3.4-25-8" stroke="#0b1f17" stroke-opacity=".5" stroke-width="1.6" fill="none"/></g></svg></div>`;
// Home page: "Today's predictions" heading and the filter bar (All, Next, Started, Ended, Saved). Saved reads the same zp-saved list the star buttons use (ticker.js).
const HFILT = `<div class="hf-wrap"><h2 class="hf-h" id="today-list">Today’s predictions</h2><div class="hf" role="group" aria-label="Filter matches"><button type="button" data-f="all" aria-pressed="true">All</button><button type="button" data-f="ns" aria-pressed="false">Next</button><button type="button" data-f="live" aria-pressed="false">Started</button><button type="button" data-f="fin" aria-pressed="false">Ended</button><button type="button" data-f="sv" aria-pressed="false">Saved</button></div><p class="hf-empty" id="hf-empty" hidden>Nothing here for this filter yet.</p></div><script>document.addEventListener('DOMContentLoaded',function(){var K='zp-saved';function sv(){try{return JSON.parse(localStorage.getItem(K)||'[]')}catch(e){return[]}}var m=document.getElementById('main'),bs=[].slice.call(document.querySelectorAll('.hf button')),b=document.getElementById('board');if(!m||!b)return;function apply(){var f=m.getAttribute('data-f')||'all',S=sv();b.querySelectorAll('.row').forEach(function(r){var show=f=='all'||(f=='ns'&&r.classList.contains('ns'))||(f=='live'&&r.classList.contains('live'))||(f=='fin'&&r.classList.contains('fin'))||(f=='sv'&&S.indexOf(r.getAttribute('data-id'))>-1);r.classList.toggle('hid',!show)});b.querySelectorAll('.lg').forEach(function(g){g.classList.toggle('hid',!g.querySelector('.row:not(.hid)'))});var e=document.getElementById('hf-empty');if(e)e.hidden=b.querySelectorAll('.row:not(.hid)').length>0}function set(f){m.setAttribute('data-f',f);bs.forEach(function(x){x.setAttribute('aria-pressed',String(x.getAttribute('data-f')==f))});apply()}bs.forEach(function(x){x.addEventListener('click',function(){set(x.getAttribute('data-f'))})});new MutationObserver(apply).observe(b,{childList:true,subtree:true});window.addEventListener('storage',apply);set('all')});</script>`;
const CAP = `<script>document.addEventListener('DOMContentLoaded',function(){var b=document.getElementById('board');if(!b)return;var all=false,v=document.createElement('button');v.type='button';v.className='viewall';b.after(v);function cap(){var r=b.querySelectorAll('article.row');r.forEach(function(x,i){x.classList.toggle('cap',!all&&i>=10)});b.querySelectorAll('section.lg').forEach(function(s){s.classList.toggle('cap',!s.querySelector('article.row:not(.cap)'))});v.hidden=all||r.length<=10;v.textContent='View all '+r.length}v.onclick=function(){all=true;cap()};document.querySelectorAll('.hf,.chips-bar,.tmain').forEach(function(e){e.addEventListener('click',function(){all=true;cap()});e.addEventListener('input',function(){all=true;cap()})});new MutationObserver(cap).observe(b,{childList:true,subtree:true});cap()})</script>`;
const DBAR = (cur) => `<nav class="dbar" aria-label="Match days">${[['football-predictions-yesterday.html', 'Yesterday'], ['football-predictions-today.html', 'Today'], ['football-predictions-tomorrow.html', 'Tomorrow'], ['live.html', 'Live']].map(([h, t]) => `<a href="${h}"${t == cur ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`;
const dayKeyOf = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(t));
const ticket = (n, ms, now) => {
  const c = slipList(ms, now, n)[0], legs = c?.legs || [];
  const rows = legs.map((x) => `<li><time>${dayKeyOf(x.m.d) > dayKeyOf(now) ? 'Tmrw ' : ''}${hm(x.m.d)}</time><span class="g">${esc(x.m.h)} v ${esc(x.m.a)}<small>${esc(x.label || MK[x.k]?.n[x.i] || '')}${c.locked ? ' · ' + legStatus(x, now) : ''}</small></span><b>${x.od.toFixed(2)}</b></li>`).join('');
  // long slips (10 odds) stay short on the home page: the games are on the slip page
  const foot = (text, cta) => `<span class="hs-f"><span>${text}</span><em>${cta} ›</em></span>`;
  const info = legs.length ? `${legs.length} games · ${c.chanceText || c.chance + '%'} chance` : 'Still being prepared';
  const body = !legs.length ? foot(info, 'Open slip') : n >= 10 ? foot(info, 'Open slip to see games') : `<ul>${rows}</ul>${foot(info, 'Open slip')}`;
  return `<a class="hslip" href="${n}-odds-predictions.html"><span class="hs-h"><b>${n} odds</b><span>${legs.length ? 'Total ' + c.od.toFixed(2) : ''}</span></span>${body}</a>`;
};
const TICKETS = () => { const now = Date.now(); return `<nav class="slips" aria-label="Today’s slips">${[2, 3, 5, 10].map((n) => ticket(n, snapFor(0), now)).join('')}</nav>`; };
const dayPage = (file, off, h1, lead, extra = {}) => page(file, { title: extra.title, desc: extra.desc, h1, lead, crumb: extra.crumb, canon: extra.canon, kp: kpFor(snapFor(off), 'o'), board: { k: 'mix', off, ms: snapFor(off) }, top: off >= 0, faq: extra.faq || faqCommon, copy: extra.copy, body: extra.body, art: extra.art, eyebrow: extra.eyebrow, cta: extra.cta, pre: (file === 'index.html' ? DBAR('Today') : '') + (off === -1 ? '<i class="sbd"></i>' : '') + (extra.pre || '') });
// Midweek, late-night, streak and corner pages. Built before the home page because it shows rows from them.
const HOMEROWS = await morePages({ page, board, snapFor, dstr, nice, TZ, RES, teamKey, esc, settled });
{
  const C = homeCopy({ day: shortDay(short(0)), banker: PV.banker(), r60: rate('o', 30, 60, 70), r70: rate('o', 30, 70, 80) });
  dayPage('index.html', 0, C.h1, 'Welcome in. We love a good matchday, so here are our picks, with the wins and the losses left where you can see them.', { ...C, pre: `${CAP}${TICKETS()}<nav class="short" aria-label="Shortcuts">${[['predictions.html', 'Markets'], ['leagues.html', 'Leagues'], ['teams.html', 'Teams'], ['tools.html', 'Tools'], ['football-predictions-yesterday.html', 'Results'], ['live.html', 'Live']].filter(([h]) => h != 'predictions.html').map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}</nav><div class="mx">${PV.radarAll()}</div>`,
    body: `${PV.safe(8, { h2: 'Strongest tips today', sub: 'Chance 75%+ · odds 1.15+', more: true })}${HOMEROWS}${homeNotes(esc)}<div class="mx">${PV.recordStrip()}${PV.leagueTiles()}</div>${PV.featured()}${C.body}` });
}
dayPage('football-predictions-today.html', 0, 'Football predictions <em>today</em>', 'Here’s what we fancy today, in kick-off order. Take your time and pick only what makes sense to you.', { canon: 'index.html', title: `Football Predictions Today (${short(0)}) | ZurePick`, desc: `Free football predictions for ${short(0)}: match tips, bookmaker odds and win chance for every game, plus today’s banker. Updated through the day.`, crumb: 'Predictions today' });
{
  const C = tomorrowCopy({ day: shortDay(short(1)), longDay: nice(1).replace(/ 20\d\d$/, '') });
  dayPage('football-predictions-tomorrow.html', 1, C.h1, C.lead, { ...C, crumb: 'Predictions tomorrow' });
}
{
  const C = yesterdayCopy({ day: shortDay(short(-1)) });
  dayPage('football-predictions-yesterday.html', -1, C.h1, C.lead, { ...C, crumb: 'Yesterday’s results' });
}

// Leagues that have games in the days shown, so each league page gets a link from a daily page
function weekendLeagues(ms) {
  const L = LG.filter((l) => l.slug != 'african-football' && ms.some(leagueTest(l)));
  return L.length ? `<h2>This weekend by league</h2><ul>${L.map((l) => `<li><a href="${l.slug}-predictions.html">${esc(l.name)} predictions</a></li>`).join('')}</ul>` : '';
}
// Weekend
{
  const dowOf = (o) => new Date(dstr(o) + 'T12:00:00Z').getUTCDay();
  let s0 = 0; while (dowOf(s0) !== 6 && dowOf(s0) !== 0) s0++;
  const offs = dowOf(s0) === 6 ? [s0, s0 + 1] : [s0], all = offs.flatMap((o) => snapFor(o));
  const C = weekendCopy({ span: weekendSpan(offs.map(short)) });
  page('football-predictions-weekend.html', { ...C, crumb: 'Weekend predictions', kp: kpFor(all, 'o'),
    body: `<div class="wk">${offs.map((o) => `<h2 class="dh">${nice(o)}</h2>${board(snapFor(o), 'o', { max: 100 })}`).join('')}</div><div class="prose">${C.text}${C.extra}${weekendLeagues(all)}</div>` });
}

// Slip switcher shown on every slip page so nobody gets stuck on 2 odds
const SLIPNAV = (cur) => `<nav class="slipsw" aria-label="Choose a slip">${[['2', '2 odds', '2-odds-predictions.html'], ['3', '3 odds', '3-odds-predictions.html'], ['5', '5 odds', '5-odds-predictions.html'], ['10', '10 odds', '10-odds-predictions.html'], ['1', 'Single shot', 'single-shot-predictions.html']].map(([k, t, h]) => `<a href="${h}"${k == cur ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`;
// 2 / 3 / 5 odds pages
for (const N of [2, 3, 5, 10]) {
  const sec = (off, when) => `<h2 class="dh">${N} odds accumulator for ${off == 0 ? 'today' : 'tomorrow'} · ${nice(off)}</h2><div class="combos">${comboHtml(snapFor(off), Date.now(), { only: N, share: true, when })}</div>`;
  const C = oddsCopy(N, { day: shortDay(short(0)) });
  page(`${N}-odds-predictions.html`, { ...C, crumb: `${N} odds accumulator`,
    body: `${SLIPNAV(N)}<div class="wk">${sec(0, 'Today’s')}${sec(1, 'Tomorrow’s')}</div><div class="prose">${C.text}${C.extra}</div>` });
}


// Strongest tips today: its own page, same picks as the home page strip but longer
{
  const SF = PV.safe(24, { empty: true });
  const C = safeCopy({ day: shortDay(short(0)) });
  page('safest-football-tips-today.html', { ...C, crumb: 'Strongest tips today', body: `${SF}<div class="prose">${C.text}${C.extra}</div>`,
    learn: ['how-accurate-are-football-predictions', 'how-to-read-football-odds', 'are-sure-odds-real'] });
}

// Single shot: one game near 2.00 odds, today and tomorrow, with an honest replay of earlier days
{
  const REC = singleRecord(snaps, dstr(0)), nGames = (o) => snapFor(o).filter((m) => m.o).length, sh = (o) => singles(snapFor(o), Date.now(), 2);
  const t0 = sh(0)[0], t1 = sh(1)[0], pct = REC.n ? Math.round((REC.w / REC.n) * 100) : 0, bpct = REC.b.n ? Math.round((REC.b.w / REC.b.n) * 100) : 0;
  const sec = (off, when) => `<h2 class="dh">Single bet prediction for ${off == 0 ? 'today' : 'tomorrow'} · ${nice(off)}</h2><div class="singles">${singleHtml(snapFor(off), Date.now(), { when })}</div>`;
  const rows = REC.last.map((x) => `<tr><td>${new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric', month: 'short' }).format(new Date(x.d + 'T12:00:00Z'))}</td><td>${esc(x.m.h)} v ${esc(x.m.a)}</td><td>${esc(x.label)}</td><td>${x.od.toFixed(2)}</td><td><span class="pr ${x.win ? 'w' : 'l'}">${x.win ? '✓ Won' : '✗ Lost'}</span></td></tr>`).join('');
  const now0 = t0 ? `Right now the shot of the day is ${esc(t0.m.h)} v ${esc(t0.m.a)}, ${esc(t0.label)} at ${t0.od.toFixed(2)}, which the market puts at ${t0.c}%.` : 'No game is priced close enough to 2.00 yet, so the shot appears a little later.';
  page('single-shot-predictions.html', {
    ...singleCopy({ day: shortDay(short(0)) }), crumb: 'Single shot predictions',
    body: `${SLIPNAV(1)}<div class="wk">${sec(0, 'Today’s')}${sec(1, 'Tomorrow’s')}</div>
<div class="prose"><h2>What “single shot” means on ZurePick</h2><p>It is one game and one outcome, bet on its own. No stacking, no “just add one more leg”. Every day we name a shot of the day and a backup, and that is the whole list. We hold the line at two games because a longer list stops being a pick and turns into a menu.</p><p>The price is the other fixed point. We aim at 2.00, so a winning 100 stake comes back as 200. If you want more return than that, the honest route is the <a href="3-odds-predictions.html">3 odds slip</a>, not a longer single price. Higher single prices mean a lower chance, and the chance is the part we care about.</p>
<h2>How the pick is chosen</h2><p>${nGames(0) ? `For today we have ${nGames(0)} games with prices. ` : ''}${nGames(1) ? `Tomorrow has ${nGames(1)} so far, and that number grows as bookmakers publish more. ` : ''}For each game that has not kicked off we start with the match result, and only a Home win or an Away win can be picked, never a draw. A win pick must also be clearly more likely than the other side, so coin-flip games are skipped. Goals markets such as Over and Under are only a fill-in on days when too few win picks exist, and never more than one of them a day.</p><p>Bookmaker prices carry a margin, so the raw odds overstate every outcome a little. We strip that margin out, which leaves the chance the market really believes in. Then we keep only outcomes priced between 1.90 and 2.20. Only if fewer than two games qualify do we widen that to 1.85 to 2.30. Of what is left, the highest chance wins, one outcome per game. Prices that look wrong, such as a missing draw price or an odd margin, are ignored. ${now0}</p>
<h2>Why the chance is only around 50%</h2><p>This surprises people, so it is worth saying plainly. Odds of 2.00 mean the market thinks the outcome happens about half the time. After the bookmaker’s margin, the best you can find near that price is usually 48 to 52%. A single at 2.00 is a close call by construction. What we do is find the best-priced close call of the day, not a safe one. If you want safer, use <a href="2-odds-predictions.html">2 odds</a> built from shorter-priced games, and accept that a 70% leg still loses three times in ten.</p>
<h2>How the shot has done so far</h2>${REC.n ? `<p>We replayed every day we hold results for. That is ${REC.days} days, using the pre-match prices saved for each one. The shot of the day won ${REC.w} of ${REC.n} (${pct}%) and the backup won ${REC.b.w} of ${REC.b.n} (${bpct}%). At a flat stake on the shot of the day that comes to ${REC.profit >= 0 ? '+' : '−'}${Math.abs(REC.profit).toFixed(1)} units. It is a small sample and we are not hiding behind that, because a few more weeks could move it either way. Prices near 2.00 are a coin flip with a margin attached, and any honest record will look like this for a while.</p><div class="sc"><table class="rt"><thead><tr><th>Date</th><th>Game</th><th>Pick</th><th>Odds</th><th>Result</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p>Results build up as days finish. Once there are a few weeks of shots, the record will sit here, wins and losses together.</p>`}
${SINGLE_VS_ACCA}
<h2>Using it without getting hurt</h2><p>Decide the stake before you open the page, and make it an amount you could lose without it mattering. Do not chase a loss with a bigger single the next day. The shot of the day is not a signal to bet more. 18+ only. If gambling is starting to feel like a problem, <a href="responsible-gambling.html">get help here</a>.</p></div>`,
    faq: SINGLE_FAQ });
}
// Guides
// numbers from our own tracked results, used inside guide text as {{TRACKED}}, {{O35}}, {{DRAWPCT}}, {{TOPSCORES}}
const GSTATS = (() => {
  const R = Object.values(RES).filter((r) => Number.isFinite(+r[3]) && Number.isFinite(+r[4]));
  const n = R.length, sc = {}; let g4 = 0, dr = 0, gs = 0;
  for (const r of R) { const x = +r[3], y = +r[4]; sc[x + '-' + y] = (sc[x + '-' + y] || 0) + 1; if (x + y >= 4) g4++; if (x == y) dr++; gs += x + y; }
  const top = Object.entries(sc).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${k} (${Math.round((v / n) * 100)}%)`);
  return { TRACKED: n.toLocaleString('en-GB'), O35: n ? Math.round((g4 / n) * 100) : 0, DRAWPCT: n ? Math.round((dr / n) * 100) : 0, AVGG: n ? (gs / n).toFixed(1) : '0', TOPSCORES: top.length > 1 ? top.slice(0, -1).join(', ') + ' and ' + top.at(-1) : 'not available yet' };
})();
const fill = (s) => String(s).replace(/\{\{(\w+)\}\}/g, (m, k) => GSTATS[k] ?? m);
// Jackpot page: a midweek (Mon-Wed) and a weekend (Thu-Sun) slip with results, plus the planner. The old guide text is replaced; the URL and guide-index entry stay.
{
  const slips = jackpotRounds(snaps, Date.now()).map(({ round, slip }) => ({ round, count: slip ? slip.legs.length : 0, html: jackpotHtml(slip, Date.now(), { share: true, round }) }));
  const J = jackpotCopy({ slips });
  const i = GUIDES.findIndex((g) => g.slug === 'jackpot-predictions');
  if (i >= 0) Object.assign(GUIDES[i], J); else { GUIDES.push({ slug: 'jackpot-predictions', ...J }); GUIDE_BY['jackpot-predictions'] = GUIDES[GUIDES.length - 1]; }
  EVERGREEN.delete('jackpot-predictions.html'); // live content: dated by the build, not a fixed review date
}
for (const g of GUIDES) page(`${g.slug}.html`, { article: g.article !== false, copy: g.copy, title: g.title, desc: g.desc, h1: g.h, lead: g.lead, crumb: g.h, eyebrow: g.eyebrow || 'ZurePick guides · plain English', faq: g.faq?.map(([q, a]) => [fill(q), fill(a)]), body: `<div class="prose">${fill(g.body)}</div>` });
const toolsLayout = (b) => {
  let x = b.replace(/<ul>(.*?)<\/ul>/s, (all, items) => `<nav class="pad">${[...items.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)].map(([, h, t], i) => `<a href="${h}"><i>${['%', '±', 'K', '₦', '⇄', '★'][i % 6]}</i>${t.charAt(0).toUpperCase() + t.slice(1)}</a>`).join('')}</nav>`);
  return x.replace('<h2>Odds converter</h2>', '<div class="calc-unit"><h2>Odds converter</h2>').replace('<h2>Accumulator calculator</h2>', '</div><div class="calc-unit"><h2>Accumulator calculator</h2>').replace('<h2>More free calculators</h2>', '</div><h2>More free calculators</h2>');
};
const guidesLayout = (b) => {
  let n = 0;
  return b.replace(/<div class="grid">(.*?)<\/div>/s, (all, inner) => `<ol class="path">${inner.replace(/<a href="([^"]+)">(.*?)<small>(.*?)<\/small><\/a>/gs, (m, h, t, d) => `<li><b>${++n}</b><a href="${h}">${t}<small>${d}</small></a></li>`)}</ol>`).replace(/<div class="grid">/g, '<div class="shelf">');
};
page('guides.html', { title: 'Football Betting Guides: Odds, BTTS, Accumulators & More', desc: 'Short, honest football betting guides: how to read odds, what BTTS and double chance mean, how accumulators work, and how to stake sensibly.', h1: 'Football betting <em>guides</em>', lead: 'Short, honest explainers for people who’d rather understand the bet before they place it. No jargon, no “sure win” nonsense.', crumb: 'Guides', eyebrow: 'Read first, bet later', body: guidesLayout(`${guidesHub({ GUIDES, MORE, TOOLS })}<div class="prose"><h2>How the league pages work</h2><p>Each league page lists the games from the last and next three days, with the bookmaker’s price, the chance it implies once the margin is removed, our tip where one clears the bar, and the result once the match is over. Where we have a table, you will also see standings, form and goal trends, so you can judge a pick before you use it.</p><h2>Which league should you follow?</h2><p>The big five (<a href="premier-league-predictions.html">Premier League</a>, <a href="la-liga-predictions.html">La Liga</a>, <a href="serie-a-predictions.html">Serie A</a>, <a href="bundesliga-predictions.html">Bundesliga</a> and <a href="ligue-1-predictions.html">Ligue 1</a>) have the deepest data and the sharpest prices. Smaller leagues, cup ties and international games can be harder to read because the bookmaker has less information too, so we are stricter about what we publish there. If you follow African football, start with the <a href="npfl-predictions.html">Nigeria Premier Football League</a>.</p><h2>Why some league pages look empty</h2><p>During international breaks, cup weeks and off-seasons a league may have no games in our window. That is normal. The page still shows recent results and fills back in as soon as fixtures are published. You can always see today’s full list on the <a href="index.html">home page</a>, or check the <a href="football-predictions-weekend.html">weekend predictions</a>.</p></div>`) });

// Contact
page('contact.html', { title: 'Contact ZurePick: Feedback, Corrections & Partnerships', desc: 'Get in touch with ZurePick by email, Telegram or WhatsApp: report a wrong result, share feedback, ask about partnerships or request a removal.', h1: 'Contact <em>ZurePick</em>', lead: 'Spotted a wrong result, got an idea, or want to work together? Say hello. A real person reads every message.', crumb: 'Contact', eyebrow: 'Email · Telegram · WhatsApp',
  body: `<div class="ct"><a class="ctc" id="em" href="contact.html"><i>✉️</i><span><b>Email</b><small>Tap to write to me</small></span></a><a class="ctc" href="https://t.me/Aiam_B" target="_blank" rel="noopener"><i>✈️</i><span><b>Telegram</b><small>Quick questions and feedback</small></span></a><a class="ctc" href="https://t.me/zurepicks" target="_blank" rel="noopener"><i>📢</i><span><b>Telegram channel</b><small>Daily slips and results</small></span></a><a class="ctc" href="https://wa.me/2347026294759?text=Hi%20ZurePick" target="_blank" rel="noopener"><i>💬</i><span><b>WhatsApp</b><small>Message me directly</small></span></a></div><noscript><p class="mut">Email: zurepick.official [at] gmail [dot] com</p></noscript>
<div class="prose"><h2>What to message us about</h2><p>Wrong score or result? Tell us the match and date and we’ll check it. Ideas for new leagues, features or guides? Send them, because many of the pages on this site started as a message. Want to partner with us or advertise? Keep it clear and legal and we’ll talk. Rights holders and clubs can ask for a badge or logo to be removed and we’ll act quickly.</p><h2>How fast we reply</h2><p>This is a small, independent site, so replies usually take a day or two, sometimes longer on big match weekends.</p><h2>Staying safe</h2><p>ZurePick never takes bets, deposits or payments, and never sells “fixed matches”. Anyone asking you for money in our name is not us. Please don’t send passwords or card details to anyone, including us. See our <a href="responsible-gambling.html">responsible gambling</a> page, and remember: 18+ only.</p></div><script>(()=>{const e=document.getElementById('em');if(!e)return;const u='zurepick.official',d='gmail.com',a=u+'@'+d;e.href='mailto:'+a+'?subject=ZurePick';e.querySelector('small').textContent=a})();</script>` });

page('partner.html', { title: 'Advertise & Partner with ZurePick | Football Sponsorship', desc: 'Partner with ZurePick: clear placements for licensed, responsible brands next to free football predictions, odds tools and results. See what we offer and how to get in touch.', h1: 'Advertise &amp; <em>partner</em> with ZurePick', lead: 'A clean, fast football site built around free predictions, odds tools and honest results. If you run a licensed, responsible brand, here is how we can work together.', crumb: 'Advertise & partner', eyebrow: 'Sponsors · brands · creators',

  body: `<div class="prose"><h2>Who reads ZurePick</h2><p>People who follow football and use odds to decide what to watch and what to bet on, mostly on their phones, mostly in West Africa Time. They arrive for today’s games, a 2 odds or 3 odds slip, a single shot, or a plain-English guide, and many come back daily to check results. We publish real traffic numbers to sponsors on request from our own analytics, and we will not quote figures we cannot show.</p><h2>Ways to work with us</h2><ul class="mk"><li><b>Home and league page placement.</b> One clearly labelled sponsor card above the match list, kept visually separate from our tips.</li><li><b>Sponsored guide or tool.</b> A clearly marked guide or calculator page on a topic your brand knows, written to our editorial standard.</li><li><b>Telegram channel mention.</b> A labelled mention in our daily slips post.</li><li><b>Fixed-term sponsorship of a market page</b> (for example 1X2, BTTS or a single league), with the sponsor named in the page header.</li></ul><h2>Our standards</h2><p>Adverts are always labelled and never mixed into our tips. Our picks are never changed for a sponsor. We only work with licensed operators and responsible brands, 18+ only, in places where their product is legal. We do not take “fixed match” or guaranteed-win offers, and we will remove any placement that misleads readers.</p><h2>Get in touch</h2><p>Send a short message with your brand, the market you target and the dates you have in mind. We reply within a day or two.</p><div class="ct"><a class="ctc" href="contact.html"><i>✉️</i><span><b>Email</b><small>Use the contact page</small></span></a><a class="ctc" href="https://t.me/Aiam_B" target="_blank" rel="noopener"><i>✈️</i><span><b>Telegram</b><small>Fastest reply</small></span></a><a class="ctc" href="https://wa.me/2347026294759?text=Hi%20ZurePick%2C%20I%20would%20like%20to%20talk%20about%20a%20partnership" target="_blank" rel="noopener"><i>💬</i><span><b>WhatsApp</b><small>Message directly</small></span></a></div><p class="mut">See also: <a href="about.html">About ZurePick</a>, <a href="how-it-works.html">how it works</a>, <a href="track-record.html">track record</a> and <a href="responsible-gambling.html">responsible gambling</a>.</p></div>`, faq: [['Do you sell tips or guaranteed wins?', 'No. ZurePick is free, shows every result win or lose, and never sells fixed matches or sure wins.'], ['Can a sponsor change the picks?', 'Never. Sponsor placements are separate and labelled, and our picks come only from the data and our published method.'], ['Which brands do you work with?', 'Licensed, responsible brands only, for adults aged 18 and over, in markets where their product is legal.']] });

// Live page: live now / next 4 hours / finished with every pick graded. Pre-rendered, then repainted by live.js.
;{
  const liveMs = [...snapFor(-1), ...snapFor(0)];
  page('live.html', { title: 'Live Football Scores & Results Today | ZurePick', desc: 'Football games in play, kick-offs in the next four hours and today’s finished results, with every ZurePick pick marked as won or lost. Updated through the day.', h1: 'Live scores &amp; <em>graded results</em>', crumb: 'Live', lead: 'Follow the matchday with us: who is playing, who is next and how our picks ended, the good and the bad.', eyebrow: 'Live · next 4 hours · results',
    pre: DBAR('Live') + '<p class="liveinfo" id="liveinfo">Scores refresh about every ten minutes, so expect a short delay.</p>',
    body: `<div id="livebox">${liveHtml(liveMs, Date.now())}</div>
<div class="prose"><h2>How to read this page</h2>
<p>The page is split by what you probably want to know at that moment. <b>Live now</b> lists games in play with the current score and minute. <b>Kicking off in the next 4 hours</b> shows what is about to start and the picks we published for each game, with the percentage the bookmakers’ prices imply. <b>Finished today</b> is the part we care about most: the final score, then one small badge per pick.</p>
<p>A green tick means the pick won, a red cross means it lost. A game can carry up to five picks because we grade every market separately: 1X2, double chance, over/under 2.5, over/under 1.5 and both teams to score. A game with only one badge simply had one pick that cleared our quality line; the others were too close to call and we kept quiet.</p>
<h2>Why the scores can lag a little</h2>
<p>We would rather tell you than pretend. The site is rebuilt from the data feed roughly every ten minutes, and your browser then reads the newest snapshot every minute. A goal can therefore show up a few minutes late. A game that has passed its kick-off time without a score yet appears as in play with no score, not as a guess.</p>
<h2>Where the finished results go</h2>
<p>Every graded pick on this page also feeds the <a href="track-record.html">track record</a>, which keeps the long-run numbers by market. If you want to see how a particular type of pick has done over a month, start there, then come back here for today. For tomorrow’s games, head to <a href="football-predictions-tomorrow.html">tomorrow’s predictions</a>; for ready-made accumulators see the <a href="2-odds-predictions.html">2 odds</a> and <a href="3-odds-predictions.html">3 odds</a> slips.</p></div>`,
    faq: [['How often does the live page update?', 'The site is rebuilt about every ten minutes from our data feed, and your open page checks for the latest snapshot every minute. Scores can be a few minutes behind a live-score app.'], ['What does a green tick or red cross mean?', 'Each badge is one published pick on that game. Green means it won, red means it lost. We grade every market on its own, so one game can show several badges.'], ['Why does a finished game show no picks?', 'Because nothing on that game reached our quality line before kick-off. We only publish picks the odds rate at 60% or more (75% for double chance and over 1.5), so some games are left without a tip.'], ['Does ZurePick show every game in the world?', 'No. We show the fixtures our data provider supplies with odds. On quiet days that can be a short list, and we would rather show fewer games than invent a pick.']],
    scripts: '<script type="module" src="live.js?v=' + BUILD + '"></script>' });
}

// Tools + glossary
const TOOL_EXTRA = {
  'odds-converter': { body: `<div class="prose"><h2>Common odds, side by side</h2><div class="sc"><table><thead><tr><th>Decimal</th><th>Fractional</th><th>American</th><th>Implied chance</th></tr></thead><tbody><tr><td>1.50</td><td>1/2</td><td>-200</td><td>66.7%</td></tr><tr><td>2.00</td><td>1/1</td><td>+100</td><td>50%</td></tr><tr><td>3.00</td><td>2/1</td><td>+200</td><td>33.3%</td></tr><tr><td>5.00</td><td>4/1</td><td>+400</td><td>20%</td></tr></tbody></table></div><h2>Why the chances never add up to 100%</h2><p>Bookmakers build a margin into every market, so the implied chances of all outcomes add up to a little more than 100%. That extra is the bookmaker’s edge. When you compare two apps, the one with the higher decimal odds on the same outcome is paying you more for the same bet.</p></div>`,
    faq: [['How do I convert fractional odds to decimal?', 'Divide the first number by the second and add 1. So 3/2 is 1.5 + 1 = 2.50.'], ['What does +150 mean in American odds?', 'A winning 100 stake returns 150 in profit, which is 2.50 in decimal. Plus numbers are underdogs.'], ['What does -200 mean in American odds?', 'You must stake 200 to win 100 in profit, which is 1.50 in decimal. Minus numbers are favourites.'], ['Are implied chances the real chances?', 'No. They include the bookmaker’s margin, so the true chance is usually a little lower than the implied figure.']] },
  'accumulator-calculator': { body: `<div class="prose"><h2>How the total odds are worked out</h2><p>Multiply the decimal odds of every leg. Odds of 1.80, 1.65 and 2.10 give 1.80 × 1.65 × 2.10 = 6.24 total odds, so a 10 stake returns 62.40 if all three win.</p><h2>Why the combined chance falls so fast</h2><p>Chances multiply too. Five picks that each have a 75% chance only have 0.75 × 0.75 × 0.75 × 0.75 × 0.75 = 23.7% of all winning, and a single lost leg loses the whole slip. Fewer legs with higher chances is the safer way to build one. See <a href="accumulator-maths-the-slip-never-shows.html">the accumulator maths</a> and <a href="how-accumulator-bets-work.html">how accumulator bets work</a>.</p></div>`,
    faq: [['How do you calculate accumulator odds?', 'Multiply the decimal odds of all selections together. The result is the total odds, and your return is the stake times the total odds.'], ['What happens if one leg of an accumulator loses?', 'The whole accumulator loses. Some bookmakers offer insurance on one lost leg, but the terms vary, so read them first.'], ['Is an accumulator a good bet?', 'It pays more, but the combined chance drops with every leg you add. Bet only what you can afford to lose.']] }
};
for (const T of TOOLS) { const X = TOOL_EXTRA[T.slug] || {}; page(`${T.slug}.html`, { title: T.title, desc: T.desc, h1: T.h, lead: T.lead, crumb: T.crumb, eyebrow: T.eyebrow, faq: [...(T.faq || []), ...(X.faq || [])], body: T.body + (X.body || '') }); }
page('football-betting-glossary.html', { title: 'Football Betting Glossary: 20+ Terms in Plain English', desc: 'A plain-English football betting glossary: accumulator, BTTS, double chance, decimal odds, implied probability, bankroll and more.', h1: 'Football betting <em>glossary</em>', lead: 'Betting talk can sound like another language. Here are the terms you’ll meet most, explained without the jargon.', crumb: 'Glossary', eyebrow: 'Plain English · A to Z',
  body: `<div class="prose"><dl class="gl">${GLOSSARY.map(([t, d]) => `<dt id="${t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}">${t}</dt><dd>${d}</dd>`).join('')}</dl><p>Want the maths behind the words? Read <a href="how-to-read-football-odds.html">how to read football odds</a>, try the <a href="odds-converter.html">odds converter</a>, or see <a href="how-accumulator-bets-work.html">how accumulators work</a>.</p></div>`,
  faq: [['What does BTTS mean in betting?', 'Both teams to score. It wins when each side scores at least once.'], ['What are decimal odds?', 'The total return per 1 staked, stake included. Odds of 2.00 return 2.']] });
// Previews, team pages, archive, weekly review
PV.write();

// Promote only reviewed, completed match reports that still pass the strict quality gate.
// All other prediction pages remain noindex and are excluded from the sitemap.
const matchIndexationReport = applyApprovedMatchIndexation(process.cwd(), { today: dstr(0), origin: SITE });
const INDEXED_MATCH_PAGES = new Set(matchIndexationReport.indexed.map((x) => x.file));
for (const item of matchIndexationReport.indexed) if (!PAGES.includes(item.file)) PAGES.push(item.file);
console.log(`Match indexation pilot: ${matchIndexationReport.indexedCount} indexed, ${matchIndexationReport.withheldCount} withheld.`);
const evidenceIndexation = applyEvidenceIndexation(process.cwd(), { origin: SITE });
for (const f of evidenceIndexation.indexed) { if (!PAGES.includes(f)) PAGES.push(f); INDEXED_MATCH_PAGES.add(f); }
// Past predictions hub: links every indexable match page, grouped by date, so no indexable page is left without an internal link.
{
  const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const rows = [...INDEXED_MATCH_PAGES].filter((f) => /^prediction-.*-\d{4}-\d\d-\d\d\.html$/.test(f)).map((f) => {
    const d = f.match(/(\d{4})-(\d\d)-(\d\d)\.html$/), slug = f.replace(/^prediction-/, '').replace(/-\d{4}-\d\d-\d\d\.html$/, '');
    const name = slug.split('-vs-').map((t) => t.split('-').map((w) => (w.length <= 3 && /^(fc|cf|sc|fk|sk|ac|as|ss|hnk|bk|afc|cd|ud|rc|ca|nk|mfk|kv|fk|ssc|vfb|tsg|sv)$/i.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1))).join(' ')).join(' v ');
    return { f, day: d ? `${d[1]}-${d[2]}-${d[3]}` : '', name };
  }).sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : a.name.localeCompare(b.name)));
  const byDay = new Map();
  for (const r of rows) { if (!byDay.has(r.day)) byDay.set(r.day, []); byDay.get(r.day).push(r); }
  const sections = [...byDay].map(([day, list]) => {
    const [y, m, d] = day.split('-').map(Number);
    const label = `${d} ${MON[m - 1]} ${y}`;
    return `<h2>${label}</h2><ul class="plain">${list.map((r) => `<li><a href="${r.f}">${esc(r.name)} prediction</a></li>`).join('')}</ul>`;
  }).join('');
  page('past-predictions.html', {
    title: 'Past Football Predictions by Date',
    desc: 'Browse past ZurePick football predictions by match date, with the standings, form and odds behind each one.',
    h1: 'Past <em>predictions</em>',
    lead: 'Every match prediction we have published and kept online, grouped by match date, newest first.',
    body: sections || '<p>No match predictions are indexed yet.</p>',
  });
  if (!PAGES.includes('past-predictions.html')) PAGES.push('past-predictions.html');
}

console.log(`Evidence-based match indexation: ${evidenceIndexation.indexed.length} of ${evidenceIndexation.considered} indexed. Not indexed because: ${JSON.stringify(evidenceIndexation.skipped)}`);

// Longer, market-specific writing for each market page (unique per market, with live 30-day numbers added from our own results).
const MKTX = {
  o: { fit: 'A 1X2 pick makes sense when one side is clearly better and the price still pays. Think of a strong home team against a side near the bottom of the table, a team chasing a title against one with nothing to play for, or a visitor who is simply much stronger on paper. It is a poor fit for evenly matched games, where the draw is a real third outcome that eats into every price.', mistakes: 'The most common mistake is backing a short-priced favourite in every game. At odds of 1.20 you need to win about five times out of six just to break even, and no market is that reliable week after week. The second is forgetting the draw: a team rated at 60% still fails to win four games in ten.', example: 'Say home is 1.80, draw 3.60 and away 4.80. Divide 1 by each price (0.556, 0.278, 0.208) and the total is 1.042, so the bookmaker is keeping about 4% as margin. Divide each by 1.042 and the market’s own chances become 53%, 27% and 20%. That is the figure we show.', links: [['single-shot-predictions.html', 'Single shot'], ['double-chance-predictions.html', 'Double chance'], ['draw-predictions.html', 'Draw predictions'], ['how-to-read-football-odds.html', 'How to read odds']] },
  dc: { fit: 'Double chance suits games where you trust one side not to lose but cannot call the winner: a good home team against a similar opponent, or a strong visitor away from home. Because it covers two of the three results, the price is short, so we only publish it when the chance is high.', mistakes: 'People often treat double chance as “safe” and pile five of them into one slip. Each leg still loses sometimes, and short prices multiply into a total that is barely worth the risk. Use it for a single leg you really believe in, not as a way to avoid thinking.', example: 'If 1X2 odds are 2.10, 3.30 and 3.60, the chances are roughly 45%, 29% and 26% after margin. Home-or-draw is therefore about 74%, which is why a fair price for 1X is near 1.35. When we show a price with a ~ sign, it is worked out this way from the 1X2 odds.', links: [['1x2-predictions.html', '1X2'], ['over-1-5-goals-predictions.html', 'Over 1.5 goals'], ['single-bet-vs-accumulator.html', 'Single vs accumulator'], ['draw-predictions.html', 'Draw predictions']] },
  ou: { fit: 'Over/Under 2.5 is about goals, so it suits games where both teams attack, defend badly, or both. Under 2.5 suits tight games between cautious sides, or fixtures where one team will happily sit deep. Look at how often each side’s games produce three or more goals, not only at the league average.', mistakes: 'The big trap is taking Over 2.5 because it feels exciting. In many leagues the line is close to a coin flip, so the price is rarely generous. Weather, a red card, an early goal and a rotated squad all swing totals, so treat every pick as one outcome out of many.', example: 'Over 2.5 at 1.90 and Under 2.5 at 1.95 imply 52.6% and 51.3%, a total of 103.9%. After removing the margin the market says about 50.6% for Over and 49.4% for Under, which is nearly a coin flip, and exactly why we only publish when one side is clearly stronger.', links: [['over-1-5-goals-predictions.html', 'Over 1.5 goals'], ['over-3-5-goals-explained.html', 'Over/Under 3.5'], ['btts-predictions.html', 'BTTS'], ['what-is-a-correct-score-bet.html', 'Correct score']] },
  o15: { fit: 'Over 1.5 needs just two goals, which most football matches produce, so it is the safest goals line and a popular accumulator leg. It fits games with at least one attacking side, and it is weakest in tight, cagey games between two defensive teams.', mistakes: 'Because the price is short, Over 1.5 only pays if you are right nearly every time. Stacking many Over 1.5 legs makes a slip that looks safe but loses to one 1-0. Also remember that 0-0 and 1-0 results do happen, particularly in lower leagues and cup ties.', example: 'Over 1.5 at 1.30 and Under 1.5 at 3.40 imply 76.9% and 29.4%. Normalised, that is about 72% and 28%. If you think the real chance of two or more goals is above 72%, the price has value; if not, skip it.', links: [['over-2-5-goals-predictions.html', 'Over 2.5 goals'], ['2-odds-predictions.html', '2 odds tips'], ['how-accumulator-bets-work.html', 'How accumulators work'], ['betting-bankroll-and-staking.html', 'Staking']] },
  bt: { fit: 'Both teams to score suits games where each side scores regularly and defends loosely, and where neither team is so dominant that the opponent cannot get a goal. No means one side fails to score, which is common when a strong favourite faces a poor attack or a team in a defensive mood.', mistakes: 'BTTS Yes loses to any clean sheet, including a 3-0 win, so a lopsided game can look like a goals game and still fail. Another mistake is ignoring injuries to a main striker or a first-choice goalkeeper, which can change the picture a lot.', example: 'BTTS Yes at 1.80 and No at 2.00 imply 55.6% and 50.0%, a total of 105.6%. After margin that is roughly 52.6% for Yes and 47.4% for No, so the market sees it as slightly more likely than not. Our published picks sit well above that.', links: [['what-is-btts-gg-bet.html', 'What BTTS means'], ['over-2-5-goals-predictions.html', 'Over 2.5 goals'], ['1x2-predictions.html', '1X2'], ['how-to-read-football-odds.html', 'How to read odds']] },
};
const mktExtra = (k, short_) => {
  const x = MKTX[k], lo = MIN[k], bands = [[lo, 70, `${lo}–69%`], [70, 80, '70–79%'], [80, 101, '80%+']].filter(([a, b]) => b > a);
  const rows = bands.map(([a, b, l]) => { const r = rate(k, 30, a, b); return r.n ? `<tr><td>${l}</td><td>${r.n}</td><td>${r.w}</td><td><b>${r.r}%</b></td></tr>` : ''; }).join('');
  return `<div class="prose"><h2>When ${short_.toLowerCase()} makes sense</h2><p>${x.fit}</p><h2>Common mistakes to avoid</h2><p>${x.mistakes}</p><h2>A worked example</h2><p>${x.example}</p>${rows ? `<h2>How our published ${short_.toLowerCase()} picks have done</h2><p>These are our own tracked results from the last 30 days, grouped by the chance we showed before kick-off. A higher bar means fewer picks and a better strike rate, and the sample is still small, so treat it as a guide, not a guarantee.</p><table class="rt"><thead><tr><th>Chance shown</th><th>Picks</th><th>Won</th><th>Strike rate</th></tr></thead><tbody>${rows}</tbody></table>` : ''}<h2>Related pages</h2><p>${x.links.map(([h, t]) => `<a href="${h}">${t}</a>`).join(' · ')}</p></div>`;
};
// Markets
for (const k in MKT) {
  const [file, name, short_, text] = MKT[k], r = rate(k);
  const MC = marketCopy(k, { day: shortDay(short(0)) });
  const PO = { title: `${name} Today (${short(0)}): Free Tips & Odds`, desc: `${short_} predictions for ${short(0)} with odds and implied chance for every match. Free, updated through the day, results tracked.`, h1: `${name.replace(' Predictions', '')} predictions <em>today</em>`, lead: text, crumb: name, kp: [...kpFor(snapFor(0), k).slice(0, 2), [r.r == null ? '–' : r.r + '%', 'Favourite hit rate, 30 days']], board: { k, off: 0, ms: snapFor(0) }, top: false,
    body: `<div class="prose"><h2>How to read ${short_} picks (without squinting)</h2><p>${text}${k == 'dc' ? ' Prices marked with ~ are estimated from the 1X2 odds, because double chance prices aren’t always in our feed. The chance shown is calculated from the same odds.' : ''}</p><p>Tap any odds button to drop it into your slip. The glowing price is the market favourite. Once a game ends you’ll see a ✓ or ✗, because a tip you can’t check is just an opinion. The <a href="track-record.html">track record</a> has the full 30-day scorecard, and the <a href="ai-betting-assistant.html">AI picker</a> can turn today’s best picks into a 2 odds or 3 odds slip in one tap.</p></div>${mktExtra(k, short_)}`,
    faq: [[`What is ${short_.toLowerCase()}?`, text], ...faqCommon.slice(1), [`How often does the ${short_.toLowerCase()} favourite win?`, r.r == null ? 'The record fills in as matches finish; see the track record page.' : `Over the last 30 days the favourite won ${r.w} of ${r.n} tracked matches (${r.r}%). That is a hit rate of the market favourite, not a promise for future games.`]] };
  page(file, MC ? { ...PO, copy: true, title: MC.title, desc: MC.desc, h1: MC.h1, lead: MC.lead, body: `<div class="prose">${MC.text}</div>`, faq: MC.faq } : PO);
}
// ---- Selection pages: one outcome of a market (home win, 1X, under 3.5…), built from the same odds and the same quality bar ----
const SEL = [
  { def: 'A bet on the home team to win. A 1-0 or 3-2 to the home side wins; a draw or an away victory loses.', file: 'home-win-predictions.html', k: 'o', sel: 0, name: 'Home Win Predictions', short: 'home win', h1: 'Home win predictions <em>today</em>',
    title: 'Home Win Predictions Today: Straight Win Tips & Odds', desc: 'Today’s home-win tips with odds and the chance the bookmakers imply. Only games where the home side is rated 60% or better. Results tracked.',
    lead: 'Games where the bookmakers rate the home side as clear favourites. Nothing here is a hunch: a game only appears when the home win is priced at 60% or better once the bookmaker’s margin is stripped out.',
    fit: 'Home wins are the bread and butter of football betting, and the market knows it: home sides win roughly four games in ten across most leagues, and a strong team playing in front of its own crowd is the simplest story to read. This page is for the games where that story is loud. Think of a top-four side hosting a team near the bottom, or a club that has barely dropped points at home all season.',
    mistakes: 'The trap is paying for the obvious. A home win priced at 1.25 needs to land about four times in five just to break even, and one slip wipes out several wins. The other mistake is ignoring team news: a favourite without its first-choice striker or goalkeeper is a different bet from the same favourite at full strength, and the price does not always catch up in time. Also check for a heavy midweek game and bad weather. If the price is very short, compare it with the 1X cover.',
    example: 'Say the bookmaker offers 1.50 on the home side, 4.20 on the draw and 6.50 on the away side. Add up 1/1.50 + 1/4.20 + 1/6.50 and you get about 1.06, so 6% is margin. Divide 1/1.50 (66.7%) by 1.06 and the home side’s real implied chance is about 63%. That clears the 60% bar, so the game would be listed. It still loses almost four times in ten, which is exactly why we show the percentage.',
    links: [['1x2-predictions.html', 'all 1X2 predictions'], ['away-win-predictions.html', 'away win predictions'], ['how-to-read-football-odds.html', 'how to read football odds']] },
  { def: 'A bet on the visiting team to win. A 0-1 or 1-3 wins; a draw or a home victory loses.', file: 'away-win-predictions.html', k: 'o', sel: 2, name: 'Away Win Predictions', short: 'away win', h1: 'Away win predictions <em>today</em>',
    title: 'Away Win Predictions Today: Straight Win Tips & Odds', desc: 'Away-win tips for today: visiting teams the bookmakers rate at 60% or better, with odds and implied chance. Free, with every result tracked.',
    lead: 'Visiting teams the bookmakers rate as clear favourites. Backing a side away from home is a harder sell, so these only show up when the market is unusually sure.',
    fit: 'An away favourite is a statement. The bookmaker has already given the home side its crowd, its pitch and its rest, and still rates the visitors above 60%. That usually means a big gap in quality: a league leader travelling to a promoted side, or a cup tie between a top club and a minnow. Away prices are also often longer than home prices for the same chance, which is why some people look here first.',
    mistakes: 'Do not assume every long-priced away side is value. A price drifting out before kick-off can mean the market knows about a missing player. And watch the schedule: a team playing its third game in a week can look great on paper and run out of legs in the second half. Strong visitors often rotate in cup weeks, so check the line-up.',
    example: 'Suppose a visiting side is priced at 1.62, with the draw at 4.00 and the home side at 5.50. After removing the margin, the away win comes out near 59%, just under our line, so it would not be listed. If the same game were 1.50 away, 4.20 draw and 7.00 home, the away chance would rise to about 64% and it would appear. A small price change can move a game across the bar, which is the point of having one.',
    links: [['1x2-predictions.html', 'all 1X2 predictions'], ['home-win-predictions.html', 'home win predictions'], ['x2-double-chance-predictions.html', 'draw or away (X2) predictions']] },
  { def: 'A bet that the home team wins or draws. A 2-0 or 1-1 wins; a 0-1 loses.', file: '1x-double-chance-predictions.html', k: 'dc', sel: 0, name: '1X Double Chance Predictions', short: 'home or draw (1X)', h1: '1X double chance <em>predictions</em> today',
    title: '1X Double Chance Predictions Today: Home or Draw Tips', desc: 'Home-or-draw (1X) tips for today: games where the home side is rated 75%+ not to lose. Free, with odds, implied chance and tracked results.',
    lead: 'The home team wins or the game is a draw. That covers two results out of three, so a pick only appears here when the bookmakers rate the home side at 75% or more not to lose.',
    fit: '1X is the careful version of a home-win bet. You give up some of the price in return for the draw, which is useful in the games where you rate the home team but suspect it will not score enough to win. It is also a favourite leg for accumulators, because each leg lands more often than a straight win.',
    mistakes: 'The prices are short, often between 1.10 and 1.30, and that is where people go wrong: stacking six of them and expecting the slip to behave like a safe bet. It does not. Six legs at 85% each combine to roughly a 38% slip. Also check that you are not paying double chance prices for a game where the straight home win is almost as likely and pays much more. Check how many goals the home side concedes and whether its main striker or goalkeeper is out.',
    example: 'A home side priced 2.10 to win with the draw at 3.30 and the away side at 3.60 has 1X implied near 74%, so it would not make this list. Move the home price to 1.65, the draw to 3.90 and the away side to 5.20, and 1X rises to about 82%. That game is listed, at a short price of roughly 1.16.',
    links: [['double-chance-predictions.html', 'all double chance predictions'], ['what-is-double-chance-bet.html', 'what double chance means'], ['x2-double-chance-predictions.html', 'draw or away (X2) predictions']] },
  { def: 'A bet that the away team wins or draws. A 0-2 or 1-1 wins; a 1-0 loses.', file: 'x2-double-chance-predictions.html', k: 'dc', sel: 2, name: 'X2 Double Chance Predictions', short: 'draw or away (X2)', h1: 'X2 double chance <em>predictions</em> today',
    title: 'X2 Double Chance Predictions Today: Draw or Away Tips', desc: 'Draw-or-away (X2) tips for today: visitors rated 75%+ not to lose. Free, with odds, implied chance and results.',
    lead: 'The visitors win or it ends level. These games only show up when the market rates the away side at 75% or higher not to lose.',
    fit: 'X2 is how you back a good away side without needing it to win. It suits matches where the visitors are the stronger team but the game could easily be tight, such as a derby, a cup second leg or a table-topper going to a side that defends deep. The draw is your insurance.',
    mistakes: 'Because away favourites are rarer, the temptation is to scrape the bottom of the list. Do not. An X2 pick below our bar was priced as a coin flip with a safety net, and over time that does not beat the margin. Also, a late team-news change on the road is common, so check the line-ups before you commit. Be careful with long journeys and strong home records.',
    example: 'A visitor priced 2.10 to win, with the draw at 3.40 and the home side at 3.70, has X2 implied at about 74%, just below our line. If the visitor shortens to 1.70, the draw moves to 3.90 and the home side drifts to 5.00, X2 rises to about 81% and the game is listed.',
    links: [['double-chance-predictions.html', 'all double chance predictions'], ['1x-double-chance-predictions.html', 'home or draw (1X) predictions'], ['away-win-predictions.html', 'away win predictions']] },
  { def: 'A bet that the match has two goals or fewer. A 1-1 or 2-0 wins; a 2-1 loses.', file: 'under-2-5-goals-predictions.html', k: 'ou', sel: 1, name: 'Under 2.5 Goals Predictions', short: 'under 2.5 goals', h1: 'Under 2.5 goals <em>predictions</em> today',
    title: 'Under 2.5 Goals Predictions Today: Free Tips & Odds', desc: 'Under 2.5 goals tips for today: tight games where the market rates two goals or fewer at 60%+. Free, with odds, chances and tracked results.',
    lead: 'Games the bookmakers expect to be low-scoring. A match lists here when the chance of two goals or fewer is 60% or better after the margin is removed.',
    fit: 'Under 2.5 is for cagey football: two cautious sides, a decider where nobody wants to lose first, or a mismatch where the favourite takes the lead and then manages the game. It is also the natural counter to a goals-heavy day. When everybody is chasing overs, the under is sometimes the better-priced side.',
    mistakes: 'The big mistake is treating a 0-0 as the target. Under 2.5 loses to a single 2-1, a penalty and an own goal, and a late goal can flip a match you were winning for eighty minutes. Late kick-offs in warm weather and games with nothing at stake are worth a second look too, because open games are common in both. One early goal can open a game up once the trailing side pushes forward.',
    example: 'If a game has Over 2.5 at 2.30 and Under 2.5 at 1.62, the raw chances are 43.5% and 61.7%, which add to 105%. Remove the 5% margin and the under is about 59%, just short of our bar. At 2.45 and 1.55 the under rises above 60% and the game would be listed.',
    links: [['over-2-5-goals-predictions.html', 'Over 2.5 goals predictions'], ['over-under-goals-betting-explained.html', 'how over/under betting works'], ['under-3-5-goals-predictions.html', 'under 3.5 goals predictions']] },
  { def: 'A bet that the match has four goals or more. A 3-1 or 2-2 wins; a 2-1 loses.', file: 'over-3-5-goals-predictions.html', k: 'o35', sel: 0, name: 'Over 3.5 Goals Predictions', short: 'over 3.5 goals', h1: 'Over 3.5 goals <em>predictions</em> today',
    title: 'Over 3.5 Goals Predictions Today: Free Tips & Odds', desc: 'Over 3.5 goals tips for today: high-scoring games the market rates at 70%+. These picks are rare, and each shows its odds. Free.',
    lead: 'Four goals or more is a big ask, so this page is often short or empty. A game only lists when the bookmakers rate Over 3.5 at 70% or higher, which does not happen often.',
    fit: 'Over 3.5 is for attacking mismatches and open leagues. Think of a very strong side against a very weak one, or two teams that concede freely. Because the line is high, prices are longer than Over 2.5, and that is the appeal.',
    mistakes: 'Do not force it. Most of the time the market rates Over 3.5 well below 50%, and an empty page is the honest answer. Chasing it with weaker games is how people end up with a long run of 2-1 and 1-1 results.',
    example: 'A game priced at 1.60 for Over 3.5 and 2.30 for Under implies about 62% for the over before the margin is removed and about 59% after, so it falls under our line. At 1.30 and 3.40 it would be about 72% and would be listed.',
    links: [['over-3-5-goals-explained.html', 'Over 3.5 goals explained'], ['under-3-5-goals-predictions.html', 'under 3.5 goals predictions'], ['over-2-5-goals-predictions.html', 'Over 2.5 goals predictions']] },
  { def: 'A bet that the match has three goals or fewer. A 2-1 or 0-0 wins; a 2-2 loses.', file: 'under-3-5-goals-predictions.html', k: 'o35', sel: 1, name: 'Under 3.5 Goals Predictions', short: 'under 3.5 goals', h1: 'Under 3.5 goals <em>predictions</em> today',
    title: 'Under 3.5 Goals Predictions Today: Free Tips & Odds', desc: 'Under 3.5 goals tips for today: games rated 70%+ to finish with three goals or fewer. Free, with odds, chances and tracked results.',
    lead: 'Three goals or fewer. This is the quiet-end counterpart to Over 3.5, and it lists when the market rates it at 70% or better.',
    fit: 'Under 3.5 is a more forgiving goals bet than Under 2.5: it still wins at 2-1 and 1-2. People use it as a safer anchor leg on an accumulator, or as the other half of a plan that pairs an away win with a low-scoring game.',
    mistakes: 'The prices are short, so a single 3-1 can cost you a lot of small wins. Be wary of games between two strong attacks with weak defences, where the market may still underrate the chance of a goal-fest. Be wary of two leaky defences with a lot at stake.',
    example: 'With Under 3.5 at 1.22 and Over 3.5 at 4.00, the raw chances are 82% and 25%, 107% in total. Strip the margin and the under is about 77%. That is well over the 70% bar, so the game would be listed.',
    links: [['under-2-5-goals-predictions.html', 'under 2.5 goals predictions'], ['over-3-5-goals-predictions.html', 'Over 3.5 goals predictions'], ['over-under-goals-betting-explained.html', 'how over/under betting works']] },
  { def: 'A bet that at least one team finishes without a goal. A 2-0 or 0-0 wins; a 2-1 loses.', file: 'both-teams-not-to-score-predictions.html', k: 'bt', sel: 1, name: 'Both Teams Not To Score Predictions', short: 'both teams not to score (BTTS No)', h1: 'Both teams not to score <em>predictions</em>',
    title: 'BTTS No Predictions Today: Both Teams Not to Score Tips', desc: 'BTTS No tips for today: games where the market rates at least one side failing to score at 60%+. See the odds, chance and tracked results.',
    lead: 'At least one team fails to score. A game lists when the bookmakers rate that at 60% or better, which usually means a strong favourite against a weak attack, or two cautious sides.',
    fit: 'BTTS No is the clean-sheet bet. It suits a dominant home side against a team that struggles to create chances, or a match where one side is likely to sit back. It also pairs naturally with a win for the favourite, because a 2-0 wins both.',
    mistakes: 'The risk is the consolation goal. A late strike from the underdog turns a comfortable win into a lost bet. Look at how often each team has scored recently, not just the headline price, and treat a team with a tired defence as a warning sign.',
    example: 'If Yes is 2.20 and No is 1.65, the raw chances are 45.5% and 60.6%, adding to about 106%. After removing the margin, No is about 57%, under our line. At 2.40 and 1.55 it clears 60% and the game would be listed.',
    links: [['btts-predictions.html', 'Both teams to score predictions'], ['what-is-btts-gg-bet.html', 'what BTTS means'], ['under-2-5-goals-predictions.html', 'under 2.5 goals predictions']] },
];
const selRate = (k, sel, days = 30, lo = 0) => { const cut = dstr(-days); let n = 0, w = 0; for (const h of HV) { const p = h.p[k]; if (h.d >= cut && p && p[0] === sel && p[1] >= lo) { n++; w += p[3]; } } return { n, w, r: n ? Math.round((w / n) * 100) : null }; };
for (const S of SEL) {
  const r = selRate(S.k, S.sel, 30, MIN[S.k]);
  let near = '';
  if (S.file == 'over-3-5-goals-predictions.html' && !visible(snapFor(0), S.k, { sel: S.sel }).length) {
    const L = [0, 1].flatMap((o) => snapFor(o)).filter((m) => Date.parse(m.d) > Date.now() && m.o35?.every((x) => x > 1))
      .map((m) => ({ m, c: Math.round((1 / m.o35[0] / (1 / m.o35[0] + 1 / m.o35[1])) * 100) })).filter((x) => x.c < MIN.o35).sort((a, b) => b.c - a.c).slice(0, 5);
    if (L.length) near = `<div class="prose"><h2>Closest games, below our bar</h2><p><b>These are not tips.</b> They are the upcoming games today and tomorrow with the highest chance of four goals or more, and none reaches our ${MIN.o35}% minimum.</p><div class="sc"><table><thead><tr><th>Game</th><th>Kick-off (WAT)</th><th>Over 3.5 odds</th><th>Chance</th></tr></thead><tbody>${L.map(({ m, c }) => `<tr><td>${esc(m.h)} v ${esc(m.a)}</td><td>${new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(m.d))}</td><td>${m.o35[0].toFixed(2)}</td><td>${c}%</td></tr>`).join('')}</tbody></table></div></div>`;
  }
  page(S.file, { title: S.title, desc: S.desc, h1: S.h1, lead: S.lead, crumb: S.name, kp: [[visible(snapFor(0), S.k, { sel: S.sel }).length || '–', 'Listed today'], [r.r == null ? '–' : r.r + '%', 'Won, last 30 days']], board: { k: S.k, off: 0, ms: snapFor(0), sel: S.sel }, top: false,
    body: near + `<div class="prose"><h2>When ${S.short} is worth a look</h2><p>${S.fit}</p><h2>Where it goes wrong</h2><p>${S.mistakes}</p><h2>A worked example</h2><p>${S.example}</p>${r.n ? `<h2>How these picks have done</h2><p>In the last 30 days we published ${r.n} ${S.short} picks at or above our quality bar, and ${r.w} won (${r.r}%). That is our own tracked record, and a small sample, so read it as a guide and not a promise. The full scorecard is on the <a href="track-record.html">track record</a>.</p>` : `<h2>Track record</h2><p>We haven’t yet published enough ${S.short} picks in the last 30 days to quote a hit rate. When we do, the numbers appear here, wins and losses together.</p>`}<h2>Keep reading</h2><p>${S.links.map(([h, t]) => `<a href="${h}">${t}</a>`).join(', ')}.</p></div>`,
    faq: [[`What does ${S.short} mean?`, S.def], [`How do you choose ${S.short} picks?`, 'We take the bookmaker’s odds for the market, remove the margin to get fair chances, and list only the games where this outcome clears our quality bar. Quiet days are normal; an empty list is better than a weak tip.'], ['Is this guaranteed?', 'No. A 70% pick still loses three times in ten. Every result, win or lose, goes on the track record page.']] });
}
const NB = buildNotes({ page, HV, MIN, MK, dstr, ldj, SITE, esc, SETTINGS });
// Leagues
// League board: today and the coming days, plus the 12 latest results from any earlier day we still hold (so quiet weeks never leave a page empty)
const POOL = (match) => { const ahead = [0, 1, 2, 3].flatMap((o) => snapFor(o)).filter(match), t0 = dstr(0);
  const past = Object.keys(snaps).filter((d) => d < t0).sort().reverse().flatMap((d) => snaps[d]).filter(match).filter(settled).slice(0, 12); return [...ahead, ...past]; };
const NEXT3 = () => [0, 1, 2].flatMap((o) => snapFor(o));
// Track record and recent results for one league, styled with the site's own card, stat and list components.
const TR_KEYS = ['o', 'dc', 'ou', 'o15', 'o35', 'bt'];
function leagueRecord(L) {
  const test = leagueTest(L), ms = HV.filter((m) => test({ lg: m.lg, cn: m.cn })).sort((x, y) => (y.d > x.d ? 1 : -1));
  const rows = TR_KEYS.map((k) => {
    const P = ms.filter((m) => m.p[k] && m.p[k][2] != null && m.p[k][1] >= MIN[k]);
    const od = P.reduce((t, m) => t + m.p[k][2], 0) / (P.length || 1);
    return { k, n: P.length, w: P.filter((m) => m.p[k][3]).length, od };
  }).filter((x) => x.n);
  const n = rows.reduce((t, x) => t + x.n, 0), w = rows.reduce((t, x) => t + x.w, 0);
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0), name = esc(L.name);
  const card = (title, body) => `<section class="mx-card"><h2>${title}</h2>${body}</section>`;

  let rec;
  if (n < 10) rec = `<p class="mut" style="margin:0">We have tracked ${n} published ${name} pick${n == 1 ? '' : 's'} so far. The win rate will appear here once there are 10.</p>`;
  else rec = `<div class="kp"><div><b>${pct(w, n)}%</b><span>Overall · ${w} of ${n} picks</span></div>` +
    rows.map((x) => `<div><b>${pct(x.w, x.n)}%</b><span>${esc(MK[x.k].l)} · ${x.w} of ${x.n} · avg ${x.od.toFixed(2)} · break-even ${Math.round(100 / x.od)}%</span></div>`).join('') +
    `</div><p class="mut" style="margin:.7rem 0 0;font-size:.82rem">Break-even is the win rate needed to stay even at the average odds, so a lower win rate on longer odds can still pay.</p>`;

  const recent = ms.slice(0, 8);
  const list = recent.map((m) => {
    const picks = TR_KEYS.filter((k) => m.p[k] && m.p[k][2] != null && m.p[k][1] >= MIN[k]).map((k) => {
      const ok = !!m.p[k][3], col = ok ? 'var(--g)' : 'var(--no)';
      return `<span style="font-size:.72rem;font-weight:700;padding:.2rem .6rem;border-radius:999px;border:1px solid ${col};color:${col};white-space:nowrap">${esc(MK[k].l)} · ${ok ? 'Won' : 'Lost'}</span>`;
    }).join('');
    return `<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.4rem .9rem;padding:.8rem 0;border-top:1px solid var(--line)"><div style="min-width:0"><div class="mut" style="font-size:.74rem">${esc(m.d)}</div><div style="font-weight:700">${esc(m.h)} <span style="font-family:var(--fd);font-weight:800;padding:0 .3rem">${m.sc[0]}–${m.sc[1]}</span> ${esc(m.a)}</div></div><div style="display:flex;flex-wrap:wrap;gap:.35rem">${picks}</div></div>`;
  }).join('');

  let out = `<div class="mx">${card(`${name} track record`, rec)}`;
  if (recent.length) out += card(`Recent ${name} results`, `<div>${list}</div>`);
  return out + `</div>`;
}

// Each league gets one of several openings and closings, chosen by league and by day, so pages read differently and change on rebuild.
const pickVariant = (seed, n) => { let h = 7; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % n; };
function leagueWriteup(L, t, fx) {
  const r = t?.rows || [], n = fx.length, plural = (k, w) => `${k} ${w}${k == 1 ? '' : 's'}`, name = esc(L.name);
  const up = fx.filter((m) => Date.parse(m.d) > Date.now()).sort((x, y) => Date.parse(x.d) - Date.parse(y.d));
  const tips = fx.filter((m) => Object.keys(MK).some((k) => { const q = pick(m, k); return q && !q.model && q.c >= MIN[k]; })).length;
  const first = up.slice(0, 2).map((m) => `${esc(m.h)} v ${esc(m.a)}`).join(' and ');
  const openings = [
    `${n ? `${plural(n, name + ' game')} are listed for the next three days` : `No ${name} games are listed for the next three days yet`}${first ? `, opening with ${first}` : ''}. ${L.intro}`,
    `${L.intro} ${n ? `The next three days bring ${plural(n, name + ' fixture')}, each with bookmaker odds, a win chance and, where the numbers allow, a pick.` : `There are no ${name} fixtures in the next three days yet, so the board fills as bookmakers publish their prices.`}`,
    `${tips ? `${plural(tips, name + ' match')} in the next three days ${tips == 1 ? 'carries' : 'carry'} a published pick.` : n ? `No ${name} match in the next three days has a pick yet, because none clears our win-chance threshold.` : `No ${name} picks are published yet.`} Picks only appear when the win chance clears the threshold for that market.`,
    `Every ${name} pick on this page shows the odds it was priced at and is tracked after the final whistle, so the record builds match by match. ${L.intro}`,
  ];
  const closings = [
    `Looking for ${name} predictions today? Switch between 1X2, double chance, over 1.5, over 2.5 and both teams to score (BTTS) above to compare the odds and win chance for each match, and tap any odds to build your slip.`,
    `To compare the ${name} markets, use the tabs above: 1X2, double chance, over 1.5, over 2.5 and BTTS show the same fixtures priced differently, and tapping any odds adds it to your slip.`,
    `Each ${name} market has its own tab above, so you can compare the same match across 1X2, double chance, over 1.5, over 2.5 and BTTS before you tap any odds into your slip.`,
  ];
  // Some leagues have fixtures but no published prices yet (for example NPFL): say so instead of describing odds that are not there.
  const priced = fx.filter((m) => { const q = pick(m, 'o'); return q && q.od; }).length;
  const noOdds = n > 0 && priced === 0, partialOdds = n > 0 && priced > 0 && priced < n;
  const partialOpening = `${plural(n, name + ' game')} ${n == 1 ? 'is' : 'are'} listed for the next three days. Bookmakers have published odds for ${priced} of ${n === 1 ? 'it' : 'them'} so far, and the rest will be priced as their odds are released. ${L.intro}`;
  const noOddsOpening = `${n ? plural(n, name + ' game') : 'No ' + name + ' games'} ${n == 1 ? 'is' : 'are'} listed for the next three days, but bookmakers have not published odds for ${n == 1 ? 'it' : 'them'} yet, so there are no win chances or picks to show. ${L.intro} The prices will appear here as soon as they are released.`;
  const noOddsClosing = `Odds for ${name} fixtures appear here once bookmakers publish them. Until then, the fixtures and the league table are the most useful parts of this page.`;
  const p = [`<p>${noOdds ? noOddsOpening : partialOdds ? partialOpening : openings[pickVariant(L.slug + dstr(0), openings.length)]}</p>`];
  if (r.length >= 2) {
    const [a, c, d] = r, gap = a.pts - c.pts, atk = [...r].sort((x, y) => y.gf - x.gf)[0], def = [...r].sort((x, y) => x.ga - y.ga)[0];
    p.push(`<p>${esc(a.team)} lead the ${name}${L.cup ? ' league phase' : ''} on ${a.pts} points from ${a.p} games${gap > 0 ? `, ${gap} point${gap == 1 ? '' : 's'} ahead of ${esc(c.team)}` : `, level on points with ${esc(c.team)}`} (${c.pts} points).${d ? ` ${esc(d.team)} are third on ${d.pts}.` : ''} ${esc(atk.team)} have scored the most goals (${atk.gf}) and ${esc(def.team)} have conceded the fewest (${def.ga}).</p>`);
    const rate = (x, key) => Number(x[key] || 0) / Math.max(1, Number(x.p || 0));
    const attackRate = [...r].sort((x, y) => rate(y, 'gf') - rate(x, 'gf'))[0];
    const defenceRate = [...r].sort((x, y) => rate(x, 'ga') - rate(y, 'ga'))[0];
    const fifth = r[Math.min(4, r.length - 1)], topFiveGap = a.pts - fifth.pts;
    const tableSignals = `<h2>What the current ${name} table tells us</h2><p>${esc(attackRate.team)} have the strongest scoring rate among the listed clubs at ${rate(attackRate, 'gf').toFixed(2)} goals per game (${attackRate.gf} in ${attackRate.p}). ${esc(defenceRate.team)} have the lowest goals-conceded rate at ${rate(defenceRate, 'ga').toFixed(2)} per game (${defenceRate.ga} in ${defenceRate.p}). ${r.length >= 5 ? `The top five span ${topFiveGap} points from first to fifth, which gives a snapshot of how tightly packed the upper part of this table is.` : `The current table contains ${r.length} listed clubs, so this comparison is limited to the available rows.`}</p>`;
    p.push(tableSignals);
  }
  p.push(`<p>${noOdds ? noOddsClosing : closings[pickVariant(L.slug + 'close' + dstr(0), closings.length)]}</p>`);
  return `<div class="prose"><h2>${name} predictions and betting tips</h2>${p.join('')}</div>`;
}
// ---- League goals profile: every tracked result between two clubs of the league's table ----
const LG_CACHE = {}, LGOALS = (L, t) => (LG_CACHE[L.slug] ??= leagueGoals(L, t));
const RESL = Object.values(RES), ALLAVG = RESL.length ? RESL.reduce((t, r) => t + r[3] + r[4], 0) / RESL.length : 2.7;
function leagueGoals(L, t) {
  const rows = t?.rows || [], set = new Set(rows.flatMap((r) => [teamKey(r.team), teamKey(r.full || '')]).filter(Boolean)), name = esc(L.name);
  const ms = RESL.filter((r) => set.has(teamKey(r[1])) && set.has(teamKey(r[2])));
  const n = ms.length;
  if (n < 5) return { html: '', faq: [], n };

  const dates = ms.map((r) => r[0]).filter(Boolean).sort();
  const sampleWindow = dates.length ? `${dates[0]} to ${dates[dates.length - 1]}` : 'dates unavailable';
  const recentByTeam = rows.map((teamRow) => {
    const key = teamKey(teamRow.team);
    const games = ms.filter((r) => teamKey(r[1]) === key || teamKey(r[2]) === key)
      .sort((a, b) => b[0].localeCompare(a[0])).slice(0, 5).map((r) => {
        const home = teamKey(r[1]) === key, gf = home ? r[3] : r[4], ga = home ? r[4] : r[3];
        return { date: r[0], opponent: home ? r[2] : r[1], venue: home ? 'H' : 'A', gf, ga, result: gf > ga ? 'W' : gf < ga ? 'L' : 'D', points: gf > ga ? 3 : gf === ga ? 1 : 0 };
      });
    if (games.length < 3) return null;
    const w = games.filter((g) => g.result === 'W').length, d = games.filter((g) => g.result === 'D').length, l = games.length - w - d;
    const points = games.reduce((sum, g) => sum + g.points, 0), gf = games.reduce((sum, g) => sum + g.gf, 0), ga = games.reduce((sum, g) => sum + g.ga, 0);
    return { team: teamRow.team, position: teamRow.pos, games, w, d, l, points, gf, ga, ppg: points / games.length };
  }).filter(Boolean);
  const recentLeaders = [...recentByTeam].sort((a, b) => b.ppg - a.ppg || (b.gf - b.ga) - (a.gf - a.ga)).slice(0, 8);
  const recentFormHtml = recentLeaders.length ? `<h2>Recent league form: last tracked games</h2><p>This compares each listed club’s most recent completed results in our records, rather than relying on the season table alone. It uses up to five league results per team; shorter samples are labelled by their actual game count.</p><div class="sc"><table><thead><tr><th>Club</th><th>Recent W-D-L</th><th>Points</th><th>Goals</th><th>Points/game</th></tr></thead><tbody>${recentLeaders.map((x) => `<tr><td>${esc(x.team)} <small>#${x.position}</small></td><td>${x.w}-${x.d}-${x.l}</td><td>${x.points}/${x.games.length * 3}</td><td>${x.gf}-${x.ga}</td><td>${x.ppg.toFixed(2)}</td></tr>`).join('')}</tbody></table></div><p>${esc(recentLeaders[0].team)} leads this recent-form comparison with ${recentLeaders[0].points} points from ${recentLeaders[0].games.length} tracked games. This is a short-run snapshot, not a forecast of the next fixture.</p>` : '';
  const recentResults = [...ms].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 8);
  const recentResultsHtml = recentResults.length ? `<h2>Latest results in our ${name} sample</h2><div class="sc"><table><thead><tr><th>Date</th><th>Home</th><th>Score</th><th>Away</th></tr></thead><tbody>${recentResults.map((r) => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td><b>${r[3]}–${r[4]}</b></td><td>${esc(r[2])}</td></tr>`).join('')}</tbody></table></div>` : '';

  // Smaller competitions still get useful, clearly bounded recent-result information.
  // Do not publish unstable league-wide percentages until the sample reaches 20 games.
  if (n < 20) {
    const html = `<div class="prose"><h2>${name}: recent tracked results</h2><p>Our records contain ${n} completed matches involving clubs in the current ${name} table, covering ${sampleWindow}. This is enough to show the latest results and a short form comparison where at least three games are available, but not enough for our league-wide goal and market-rate summary. We withhold those percentages until the sample reaches 20 matches.</p>${recentFormHtml}${recentResultsHtml}<p class="mut">This is a partial results sample, not a complete official league record. Missing results are not counted as losses.</p></div>`;
    return { html, faq: [], n };
  }

  const c = (f) => ms.filter(f).length, P = (x) => Math.round((x / n) * 100), tg = ms.reduce((a, r) => a + r[3] + r[4], 0), avg = tg / n;
  const hw = c((r) => r[3] > r[4]), dr = c((r) => r[3] == r[4]), aw = n - hw - dr, o15 = c((r) => r[3] + r[4] >= 2), o25 = c((r) => r[3] + r[4] >= 3), o35 = c((r) => r[3] + r[4] >= 4), bt = c((r) => r[3] > 0 && r[4] > 0), z = c((r) => r[3] + r[4] == 0);
  const hg = ms.reduce((a, r) => a + r[3], 0) / n, ag = ms.reduce((a, r) => a + r[4], 0) / n;
  const top = [...ms].sort((x, y) => y[3] + y[4] - (x[3] + x[4]))[0], big = [...ms].sort((x, y) => Math.abs(y[3] - y[4]) - Math.abs(x[3] - x[4]))[0];
  const rel = avg > ALLAVG + 0.25 ? `That is more than the ${ALLAVG.toFixed(2)} goals a game across every league we track, so ${name} leans towards the goals markets.` : avg < ALLAVG - 0.25 ? `That is less than the ${ALLAVG.toFixed(2)} goals a game across every league we track, so ${name} is a tighter league than most.` : `That is close to the ${ALLAVG.toFixed(2)} goals a game across every league we track, so ${name} sits in the middle of the pack.`;
  const mk = [];
  if (P(o25) >= 55) mk.push(`Over 2.5 goals has been the more common outcome here, landing ${P(o25)}% of the time, so the “over” side starts with a head start before you look at any single game.`);
  else if (P(o25) <= 45) mk.push(`Over 2.5 landed only ${P(o25)}% of the time, which makes under 2.5 and over 1.5 the markets that fit the league’s pattern better.`);
  else mk.push(`Over 2.5 landed ${P(o25)}% of the time, almost an even split, so game-by-game information matters more than the league label here.`);
  if (P(bt) >= 55) mk.push(`Both teams scored in ${P(bt)}% of games, so BTTS “Yes” has suited this league.`); else if (P(bt) <= 45) mk.push(`Both teams scored in just ${P(bt)}% of games, so one-sided scorelines are common and BTTS “No” deserves a look.`); else mk.push(`BTTS landed in ${P(bt)}% of games, close to an even call.`);
  const homeNote = P(hw) >= 47 ? `Home advantage is strong: home teams won ${P(hw)}% of games.` : P(hw) <= 38 ? `Home advantage is weak here: home teams won only ${P(hw)}% of games, with away sides taking ${P(aw)}%.` : `Home teams won ${P(hw)}% of games, which is about what you’d expect.`;
  const lowN = n < 60 ? ` The sample is still small, so treat every percentage as an early guide.` : '';
  const html = `<div class="prose"><h2>${name} goals and results profile</h2><p>We hold ${n} ${name} results between clubs in the current table, covering ${sampleWindow}. They produced ${tg} goals, an average of ${avg.toFixed(2)} per game. ${rel} These are the results available in our records, not a claim of a complete official league database.</p>${recentFormHtml}${recentResultsHtml}<div class="sc"><table><thead><tr><th>Stat</th><th>${name}</th></tr></thead><tbody><tr><td>Over 1.5 goals</td><td>${P(o15)}%</td></tr><tr><td>Over 2.5 goals</td><td>${P(o25)}%</td></tr><tr><td>Over 3.5 goals</td><td>${P(o35)}%</td></tr><tr><td>Both teams to score</td><td>${P(bt)}%</td></tr><tr><td>Home win / draw / away win</td><td>${P(hw)}% / ${P(dr)}% / ${P(aw)}%</td></tr><tr><td>Goalless draws</td><td>${z}</td></tr></tbody></table></div><h2>Which markets fit ${name}?</h2><p>${mk.join(' ')}${lowN}</p><h2>Home advantage and the draw</h2><p>${homeNote} Draws ended ${P(dr)}% of games. Home sides scored ${hg.toFixed(2)} a game and away sides ${ag.toFixed(2)}. ${P(dr) >= 28 ? `With that many draws, double chance and draw no bet are worth comparing with the plain 1X2 price.` : `Draws are not especially common, so the 1X2 market is rarely a lottery on the middle result.`}</p><h2>Extremes from the games we hold</h2><p>The highest-scoring game was ${esc(top[1])} ${top[3]}–${top[4]} ${esc(top[2])} (${top[0]}), and the biggest margin came in ${esc(big[1])} ${big[3]}–${big[4]} ${esc(big[2])} (${big[0]}). ${z ? `${z} game${z == 1 ? '' : 's'} finished 0–0.` : 'None finished 0–0.'}</p><p class="mut">Want the same idea for another league or a market? See the <a href="over-under-goals-betting-explained.html">over/under goals guide</a> and the <a href="how-it-works.html">methodology</a>.</p></div>`;
  const faq = [[`How many goals are scored in the ${L.name}?`, `${avg.toFixed(2)} per game across the ${n} results we hold. Over 2.5 landed ${P(o25)}% of the time.`], [`Does BTTS land often in the ${L.name}?`, `Both teams scored in ${P(bt)}% of the ${n} games we track.`], [`How much does home advantage matter in the ${L.name}?`, `Home teams won ${P(hw)}%, draws were ${P(dr)}% and away teams won ${P(aw)}% of the games we hold.`]];
  return { html, faq, n };
}
for (const L of LG) {
  const t = TABLES[L.slug], fx = NEXT3().filter(leagueTest(L)), r = t?.rows || [];
  const faq = [[`Where can I find free ${L.name} predictions today?`, `Right here. ZurePick lists the next three days of ${L.name} fixtures with odds, win chance and picks. It is free and needs no sign-up.`],
    ...(r.length ? [[`Who is top of the ${L.name}?`, `${r[0].team} lead the ${L.name} on ${r[0].pts} points after ${r[0].p} games, according to the table above.`]] : []),
    [`How does the ${L.name} work?`, L.intro], ...LGOALS(L, t).faq, ...faqCommon.slice(1, 3)];
  const OPTS = { title: `${L.name} Predictions Today – Tips, ${r.length ? 'Odds & Table' : 'Fixtures & Odds'} | ZurePick`, desc: `${L.name} predictions today: free tips, odds and win chance for the next 3 days of fixtures${r.length ? ', plus the current league table' : ''}. Results tracked.`,
    h1: `${logoImg(emblemOf(t), L.name, 'lgo big')} ${L.name} predictions &amp; tips <em>today</em>`, lead: `Free ${L.name} predictions for the next three days: 1X2, double chance, over 1.5, over 2.5 and BTTS, with odds, win chance and live scores.${r.length ? ' Includes the current league table.' : ''}`,
    crumb: L.name, board: { k: 'o', off: 0, ms: POOL(leagueTest(L)), mode: 'league', spec: { id: L.id, name: L.name, names: L.names, countries: L.countries } }, top: false,
    body: `<div class="mx">${leaguePulse(L, t, HV)}${PV.radar(L)}</div>` + standingsHtml(t, L.name, !!L.cup) + leagueWriteup(L, t, fx) + leagueRankings(L, t, RES, PV.tlink, dstr(0)) + LGOALS(L, t).html + leagueRecord(L) + PV.linksFor(L), faq };
  if (L.slug === 'african-football') {
    const AF = africanCopy();
    page(L.slug + '-predictions.html', { ...OPTS, copy: true, title: AF.title, desc: AF.desc, h1: `${logoImg(emblemOf(t), L.name, 'lgo big')} ${AF.h1}`, lead: AF.lead,
      body: `<div class="mx">${leaguePulse(L, t, HV)}${PV.radar(L)}</div>` + standingsHtml(t, L.name, !!L.cup) + `<div class="prose">${AF.text}</div>` + LGOALS(L, t).html + leagueRecord(L) + PV.linksFor(L), faq: [...AF.faq, ...LGOALS(L, t).faq.slice(0, 2)] });
  } else page(L.slug + '-predictions.html', OPTS);
}
// Leagues hub
page('leagues.html', { title: 'Football Leagues – Predictions by League | ZurePick', desc: 'Pick a league: Premier League, La Liga, Serie A, Bundesliga, Ligue 1 and European cup predictions.', h1: 'Predictions by <em>league</em>', lead: 'Choose a competition to see its fixtures for the next three days, plus odds, tips and the league table.', body: `<div class="grid">${LG.map((l) => `<a class="lgc" href="${l.slug}-predictions.html">${logoImg(emblemOf(TABLES[l.slug]) || l.logo || (l.id >= 100000 ? `https://sports.bzzoiro.com/img/league/${l.id - 100000}/` : l.id ? `https://media.api-sports.io/football/leagues/${l.id}.png` : ''), l.name, 'lgo')}<span><b>${l.name}</b><small>${l.cn}</small></span></a>`).join('')}</div><div class="prose"><h2>How the league pages work</h2><p>Each league page lists the games from the last and next three days, with the bookmaker’s price, the chance it implies once the margin is removed, our tip where one clears the bar, and the result once the match is over. Where we have a table, you will also see standings, form and goal trends, so you can judge a pick before you use it.</p><h2>Which league should you follow?</h2><p>The big five (<a href="premier-league-predictions.html">Premier League</a>, <a href="la-liga-predictions.html">La Liga</a>, <a href="serie-a-predictions.html">Serie A</a>, <a href="bundesliga-predictions.html">Bundesliga</a> and <a href="ligue-1-predictions.html">Ligue 1</a>) have the deepest data and the sharpest prices. Smaller leagues, cup ties and international games can be harder to read because the bookmaker has less information too, so we are stricter about what we publish there. If you follow African football, start with the <a href="npfl-predictions.html">Nigeria Premier Football League</a>.</p><h2>Why some league pages look empty</h2><p>During international breaks, cup weeks and off-seasons a league may have no games in our window. That is normal. The page still shows recent results and fills back in as soon as fixtures are published. You can always see today’s full list on the <a href="index.html">home page</a>, or check the <a href="football-predictions-weekend.html">weekend predictions</a>.</p></div>` });
// Track record
const bands = [[0, 50, 'Under 50%'], [50, 60, '50–59%'], [60, 70, '60–69%'], [70, 80, '70–79%'], [80, 101, '80%+']];
const rows = Object.keys(MK).map((k) => { const r = rate(k, 30); return `<tr><td>${MK[k].l}</td><td>${r.n}</td><td>${r.w}</td><td><b>${r.r == null ? '–' : r.r + '%'}</b></td></tr>`; }).join('');
const brows = bands.map(([lo, hi, l]) => { const r = rate('o', 30, lo, hi); return `<tr><td>${l}</td><td>${r.n}</td><td>${r.w}</td><td><b>${r.r == null ? '–' : r.r + '%'}</b></td></tr>`; }).join('');
page('track-record.html', { title: 'Track Record – Football Prediction Results & Hit Rate | ZurePick', desc: 'Every ZurePick pick is tracked. See hit rates for each market over 30 days and how often higher-chance picks really win.', h1: 'Our <em>track record</em>', lead: `Every finished match with pre-match odds is stored with its pick and result. ${HV.length} matches tracked so far.`,
  body: `${renderAccountability(H,Object.values(snaps).flat(),dstr(-30),dstr(0))}<div class="prose"><h2>Last 30 days by market</h2><div class="sc"><table><thead><tr><th>Market</th><th>Picks</th><th>Won</th><th>Hit rate</th></tr></thead><tbody>${rows}</tbody></table></div><h2>Does higher implied chance win more often? (1X2)</h2><div class="sc"><table><thead><tr><th>Implied chance</th><th>Picks</th><th>Won</th><th>Hit rate</th></tr></thead><tbody>${brows}</tbody></table></div><p class="mut">Tables show every tracked pick; the site publishes only picks at 60%+ (75%+ for double chance and over 1.5). Hit rate here is how often the bookmaker favourite won. It measures the market, not a separate prediction model, and small samples move a lot. Past results do not guarantee future ones.</p></div><div class="prose"><h2>How we track every pick</h2><p>Each finished match with pre-match odds is stored with the pick we would have made and the final score. Nothing is removed afterwards, wins or losses. The hit rate is simply the share of tracked picks that won, shown by market and by implied chance, so you can see whether higher-chance picks really win more often.</p><h2>How to read these numbers</h2><p>A 70% hit rate does not mean every pick wins seven times in ten in any short run. Small samples swing widely, and a run of losses is normal. Use the tables to judge a market over weeks, not a single day. For the reasoning behind this, read <a href="why-a-70-percent-pick-still-loses.html">why a 70 percent pick still loses</a> and <a href="how-accurate-are-football-predictions.html">how accurate football predictions are</a>.</p></div>`, faq: [['Does ZurePick hide losing picks?', 'No. Every finished match with pre-match odds is stored with its pick and result, and the tables count wins and losses alike.'], ['What hit rate counts as good?', 'It depends on the odds. A 75% hit rate on short-priced picks can still lose money, so look at hit rate together with the odds and the number of picks.'], ['How often is the track record updated?', 'It updates as matches finish and their results are recorded.']] });
// How it works
{
  const C = howCopy();
  page('how-it-works.html', { ...C });
}
{
  const sum = (lo, hi) => ['o', 'ou', 'bt'].reduce((s, k) => { const r = rate(k, 30, lo, hi); return { n: s.n + r.n, w: s.w + r.w }; }, { n: 0, w: 0 });
  const pc = (s) => ({ ...s, r: s.n ? Math.round((s.w / s.n) * 100) : null });
  const bands = [[60, 70, '60–69%'], [70, 80, '70–79%'], [80, 101, '80%+']].map(([lo, hi, l]) => ({ l, ...pc(sum(lo, hi)) }));
  const C = howWePickCopy({ bands, hi: pc(sum(70, 101)), banker: PV.banker() });
  page('how-we-pick.html', { ...C, crumb: 'How we pick' });
}
page('about.html', { title: 'About ZurePick – Free Football Predictions & How We Work', desc: 'ZurePick publishes free football predictions with odds, implied chance and tracked results. Learn who we are, what we publish and how we stay honest.', h1: 'About <em>ZurePick</em>', lead: 'A free football predictions site built around one idea: show the numbers, then show whether they were right.',
  body: `<div class="prose"><h2>What we publish</h2><p>Every day ZurePick lists the day’s football fixtures with bookmaker odds, the market’s implied chance for each result and a pick in the main markets: 1X2, double chance, over/under 1.5 and 2.5 goals and both teams to score. Scores update as games are played, and every pick turns green or red at full time.</p><h2>Why you can trust the numbers</h2><p>Every finished pick is stored and counted on the <a href="track-record.html">track record</a> page, wins and losses alike. We explain exactly how picks are made on <a href="how-it-works.html">How it works</a>, and we never promise sure wins, because nobody can.</p><h2>Quality over quantity</h2><p>We don’t predict every game. We publish a pick only when it clears our quality bar, and games without a strong enough pick are left off the board.</p><h2>Fixtures without odds</h2><p>For games with no bookmaker prices, ZurePick uses a team-record model built from tracked results. It only publishes when it has enough games for both teams and the pick clears the same bar, and it is labelled so you can tell it apart from odds-based picks.</p><h2>Who runs ZurePick</h2><div class="ocard"><div class="ocard-av">${SETTINGS.ownerPhoto ? `<img src="${esc(SETTINGS.ownerPhoto)}" alt="${esc(SETTINGS.ownerName)}" width="96" height="96">` : `<svg viewBox="0 0 120 120" role="img" aria-label="${esc(SETTINGS.ownerName || 'ZurePick')} monogram" xmlns="http://www.w3.org/2000/svg"><circle cx="60" cy="60" r="58" fill="#fff" stroke="#d9dee7" stroke-width="2"/><circle cx="60" cy="60" r="50" fill="none" stroke="#eef1f6" stroke-width="2"/><text x="60" y="73" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-size="38" font-weight="700" fill="#1f2937" letter-spacing="1">ASJ</text></svg>`}</div><div class="ocard-id"><b>${esc(SETTINGS.ownerName || 'The ZurePick team')}</b><small>${esc(SETTINGS.ownerRole || '')}</small><div class="ocard-chips"><span>In football predictions since 2019</span><span>Every result posted</span></div></div></div><div class="ocard-bio"><p>I have worked in football predictions since 2019, back when there were no APIs and no automation. Fixtures, odds and results were gathered and checked by hand, one game at a time. ZurePick carries what those years taught me: nothing is published that I could not trace back to a bookmaker’s price.</p><p>After years of watching tips sites hide their losses and shout about “sure” wins, I started ZurePick to do the opposite. Every result is posted on the track record, win or lose, so you can judge for yourself. Every pick is tied to real odds, every result goes on the track record, win or lose, and a game with no strong pick is left empty instead of padded.</p><p>I don’t sell fixed matches, VIP groups or guaranteed wins, because after this long in the game I know none of them are real. What you get here is honest numbers, explained plainly, so you can make your own call.</p>${SETTINGS.ownerBio ? `<p>${esc(SETTINGS.ownerBio)}</p>` : ''}<p class="ocard-sign">— ${esc(SETTINGS.ownerName || '')}</p><p>Questions, corrections or a result you think we graded wrongly? Use the <a href="contact.html">contact page</a> or message me on <a href="https://t.me/Aiam_B" rel="noopener">Telegram</a>. Corrections are made openly. For sponsorship, see <a href="partner.html">advertise &amp; partner</a>.</p></div><h2>Play responsibly</h2><p>ZurePick is for adults aged 18+ and is information, not betting advice. Read our <a href="responsible-gambling.html">responsible gambling</a> page.</p></div>` });
page('responsible-gambling.html', { title: 'Responsible Gambling – Help & Limits | ZurePick', desc: 'Betting should be entertainment. Set limits, never chase losses and find free support if gambling stops being fun.', h1: 'Responsible <em>gambling</em>', lead: 'Predictions are information, not advice. Betting is for adults aged 18+.', body: `<div class="prose"><ul><li>Only stake money you can afford to lose and set a budget first.</li><li>Never chase losses. A bad run does not mean a win is due.</li><li>Take breaks, and stop if betting stops being enjoyable.</li><li>Check that betting is legal where you live.</li></ul><p>Free support in Nigeria: <a href="https://gamblealert.org/contact/" rel="noopener">Gamble Alert</a>, +234 705 889 0073. In the UK: <a href="https://www.gamcare.org.uk/get-support/talk-to-us-now/" rel="noopener">National Gambling Helpline</a>, 0808 8020 133 (24 hours). Elsewhere: <a href="https://www.gamblingtherapy.org" rel="noopener">GamblingTherapy.org</a></p></div>` });
// ---- Trust pages: privacy, terms, disclaimer ----
const counter = SETTINGS.goatcounter ? 'GoatCounter' : SETTINGS.plausibleDomain ? 'Plausible Analytics' : '';
page('privacy.html', { title: 'Privacy Policy | ZurePick', desc: 'What ZurePick stores on your device, which outside services load with the site and what we do with messages you send us.', h1: 'Privacy <em>policy</em>', lead: 'Short and plain: what this site stores, what other services see and what we do not do.',
  body: `<div class="prose"><h2>The short version</h2><p>ZurePick has no accounts, no sign-up and no payments. We do not ask for your name and we do not sell personal information, because we do not collect it ourselves.</p><h2>What stays on your device</h2><p>The slip builder remembers the games you add to your slip, and a small setting remembers which data source the site should use. Both are saved in your browser’s local storage on your own device. Google AdSense adverts are described below.</p><h2>What other services see when you visit</h2><p>Loading a page involves a few outside services. Like any web server, each of them can see your IP address and basic browser details:</p><ul><li><b>GitHub Pages</b> hosts the site and may keep ordinary server logs.</li><li><b>Render</b> hosts the live data service that updates scores and odds on the page.</li><li><b>Google Fonts</b> supplies the typefaces.</li><li><b>football-data.org</b> supplies team crest images.</li></ul><p>Their own privacy policies explain what they keep.</p><h2>Visit counting</h2>${counter ? `<p>We use ${counter} to count visits and see which pages are read. It does not use cookies and does not follow you across other websites.</p>` : '<p>We do not currently run visitor analytics. If we add a privacy-friendly visit counter, we will say so here first.</p>'}<h2>Advertising</h2><p>ZurePick shows adverts from Google through Google AdSense. Google and its partners use cookies and similar technology to show ads based on your visits to this site and to other sites on the internet. Where the law requires it, we ask for your consent before these cookies are set.</p><p>You can control personalised advertising in your Google Ads Settings at adssettings.google.com, or opt out of many third-party vendors’ cookies at aboutads.info. To learn more about how Google uses data from sites and apps that use its services, see policies.google.com/technologies/partner-sites.</p><h2>Links and sharing</h2><p>The Telegram and WhatsApp buttons open those apps with a prepared message. Nothing is sent until you choose to send it, and those services have their own policies.</p><h2>If you contact us</h2><p>If you write to us by email or Telegram, we keep your message only as long as we need it to reply or to fix a mistake you reported.</p><h2>Age</h2><p>This site is for adults aged 18 and over.</p><h2>Changes</h2><p>If we add a service that handles visitor data, we will update this page first. Last updated: November 2026. Questions? Use the <a href="contact.html">contact page</a>.</p></div>` });
page('terms.html', { title: 'Terms of Use | ZurePick', desc: 'The rules for using ZurePick: information not advice, 18+ only, how accurate the data is and where our responsibility ends.', h1: 'Terms of <em>use</em>', lead: 'Plain rules for using the site. By using ZurePick you agree to them.',
  body: `<div class="prose"><h2>What ZurePick is</h2><p>ZurePick publishes football information: fixtures, scores, bookmaker odds, the chances those odds imply and picks worked out from them. If you do not agree with these terms, please do not use the site.</p><h2>Information, not advice</h2><p>Everything here is general information and entertainment. It is not financial, legal or betting advice, and no pick is guaranteed. Only stake money you can afford to lose.</p><h2>18+ and local law</h2><p>You must be at least 18, or the legal gambling age where you live if that is higher. Betting is not legal everywhere, and it is your responsibility to check the law where you are.</p><h2>Accuracy</h2><p>We take care with scores, odds and results, but the data comes from outside providers and can be late, wrong or missing. Odds move, and the price at your bookmaker may differ from the one we show, so check before you bet. If you spot a mistake, tell us on the <a href="contact.html">contact page</a> and we will look at it.</p><h2>Our content</h2><p>The text, design and tracked results on this site belong to ZurePick. You may quote short extracts with a link back. Please do not copy whole pages or republish our picks as your own.</p><h2>Other websites</h2><p>We link to services such as Telegram and WhatsApp. We do not control them and are not responsible for what they publish or do.</p><h2>Limits on our responsibility</h2><p>The site is provided as it is. To the extent the law allows, ZurePick is not responsible for any loss that follows from using the site or acting on a pick, including betting losses.</p><h2>Changes</h2><p>We may update these terms from time to time, and the latest version is always on this page. Last updated: November 2026.</p></div>` });
page('disclaimer.html', { title: 'Betting Disclaimer | ZurePick', desc: 'Betting always carries risk. Read how to treat ZurePick percentages, picks and track record, and where to find help.', h1: 'Betting <em>disclaimer</em>', lead: 'The honest fine print: what our numbers are, and what they are not.',
  body: `<div class="prose"><h2>Betting involves risk</h2><p>You can lose money on every bet, including ones that look very likely. Never stake money you need for rent, food or bills, and never chase a loss.</p><h2>What the percentages are</h2><p>The percentages on this site are estimates worked out from bookmaker odds with the margin removed. They describe what the market believes, not what will happen. A 70% pick still loses three times in ten.</p><h2>Past results do not predict the future</h2><p>Our track record and replays show how picks did before. A good week proves nothing about the next one, and a bad week does not either. There are no “sure” tips, and anyone who sells one is not telling you the truth. Read <a href="are-sure-odds-real.html">are sure odds real?</a> for the maths.</p><h2>Independent site</h2><p>ZurePick is independent. It is not affiliated with any league, club or bookmaker named on the site, and all names are used only to describe the games.</p><h2>If betting stops being fun</h2><p>Set limits, take breaks and talk to someone you trust. Our <a href="responsible-gambling.html">responsible gambling page</a> lists ways to get help. This site is for people aged 18 and over.</p></div>` });

// ---- Draw predictions: the games the market rates most likely to end level (from the 1X2 prices we hold) ----
{
  const fair = (od) => { const t = od.reduce((a, x) => a + 1 / x, 0); return od.map((x) => 1 / x / t); };
  const okO = (m) => Array.isArray(m.o) && m.o.length == 3 && m.o.every((x) => x > 1);
  const top = (off, n = 8) => snapFor(off).filter((m) => okO(m) && state(m).k == 'ns').map((m) => ({ m, q: fair(m.o)[1] })).sort((a, b) => b.q - a.q || a.m.d.localeCompare(b.m.d)).slice(0, n);
  const rows = (L) => L.map(({ m, q }) => `<tr><td>${hm(m.d)}</td><td>${esc(m.h)} v ${esc(m.a)}<small class="lgs">${esc(m.lg)}</small></td><td>Draw</td><td>${m.o[1].toFixed(2)}</td><td><span class="pr dr">${Math.round(q * 100)}%</span></td></tr>`).join('');
  const tbl = (off, when) => { const L = top(off); return `<h2 class="dh">${when} most draw-prone games · ${nice(off)}</h2>` + (L.length ? `<div class="sc"><table class="rt"><thead><tr><th>Kick-off</th><th>Game</th><th>Pick</th><th>Odds</th><th>Draw chance</th></tr></thead><tbody>${rows(L)}</tbody></table></div>` : '<p class="mut">No game with a full set of prices is waiting for kick-off yet. The list appears as soon as bookmakers publish them.</p>'); };
  // replay: the five games with the highest draw chance on each day we hold results for
  const REP = (() => {
    let days = 0, n = 0, w = 0, ret = 0, ps = 0, an = 0, aw = 0;
    for (const d of Object.keys(snaps).filter((d) => d < dstr(0)).sort()) {
      const done = (snaps[d] || []).filter((m) => settled(m) && okO(m)); if (done.length < 8) continue;
      days++; for (const m of done) { an++; if (m.sc[0] == m.sc[1]) aw++; }
      for (const { m, q } of done.map((m) => ({ m, q: fair(m.o)[1] })).sort((a, b) => b.q - a.q).slice(0, 5)) { n++; ps += q; if (m.sc[0] == m.sc[1]) { w++; ret += m.o[1]; } }
    }
    return { days, n, w, ret, avg: n ? ps / n : 0, base: an ? aw / an : 0, an };
  })();
  const profit = REP.ret - REP.n;
  page('draw-predictions.html', { title: 'Draw Predictions Today: Games Most Likely to End Level | ZurePick', desc: 'The games the bookmakers rate most likely to end in a draw today and tomorrow, with draw odds, the real chance and an honest replay of how they did.', h1: 'Draw <em>predictions</em>', crumb: 'Draw predictions', eyebrow: 'Draws · built from 1X2 prices · updated through the day',
    lead: 'A draw is the hardest result to call. This page ranks the games where the market sees a draw as most plausible, and shows how that has worked out.',
    body: `<div class="wk">${tbl(0, 'Today’s')}${tbl(1, 'Tomorrow’s')}</div><div class="prose"><h2>What a draw pick means here</h2><p>${REP.n ? `A draw is almost never the market’s favourite result. The five games with the highest draw chance on a normal day average only about ${Math.round(REP.avg * 100)}%, which is a fair draw price near ${(1 / REP.avg).toFixed(1)}. ` : ''}So these are not “likely” draws. They are the games where a draw is relatively most plausible: two evenly matched sides, low expected goals, or both. We take the bookmaker’s draw price, remove the margin and rank games by the chance that is left.</p><h2>How these picks have done</h2>${REP.n >= 15 ? `<p>We replayed the ${REP.days} days we hold results for. On each day we took the five games with the highest draw chance. That is ${REP.n} games, and ${REP.w} ended level (${Math.round((REP.w / REP.n) * 100)}%). Across every game with prices, ${Math.round(REP.base * 100)}% ended level (${REP.an} games). A flat stake on each of those draws would have ${profit >= 0 ? 'returned +' : 'lost '}${Math.abs(profit).toFixed(1)} units. It is a small sample, so read it as a description and not a promise. Draw odds near 3.30 need a draw about 30% of the time just to break even.</p>` : '<p>There are not enough finished games with prices yet to show a fair replay. It appears here as results build up.</p>'}<h2>Should you back draws?</h2><p>It is one of the harder bets in football, because the result can look obvious for 85 minutes and still end level. If you like a team but fear a draw, <a href="what-is-draw-no-bet.html">draw no bet</a> refunds your stake on a draw and <a href="what-is-double-chance-bet.html">double chance</a> covers two of the three results. Both pay less. Whatever you choose, keep the stake small and read <a href="are-sure-odds-real.html">why no tip is ever sure</a>.</p></div>`,
    faq: [['How do you predict a draw?', 'We take the bookmaker’s draw price, remove the margin and rank games by the chance that is left. Evenly matched teams and low-scoring games rank highest.'], ['How often do football games end in a draw?', `In the ${GSTATS.TRACKED} finished games we track, ${GSTATS.DRAWPCT}% ended level.`], ['What odds do draws usually pay?', 'For most games between about 3.00 and 4.00. The tightest, lowest-scoring games sit at the shorter end.'], ['Is there a safer way to cover the draw?', 'Yes. Double chance covers two of the three results, and draw no bet refunds your stake if the game ends level. Both pay less than a straight win.']] });
}

// Tools
page('tools.html', { title: 'Betting Odds Tools – Odds Converter & Accumulator Calculator | ZurePick', desc: 'Free odds converter (decimal, fractional, American) and accumulator calculator with implied chance.', h1: 'Odds <em>tools</em>', lead: 'Convert odds and see what an accumulator really pays and risks.',
  body: toolsLayout(`<div class="prose"><h2>Odds converter</h2><p><label>Decimal odds <input class="f" id="d" type="number" step="0.01" min="1.01" value="2.50"></label></p><p id="dr" class="mono"></p><h2>Accumulator calculator</h2><p><label>Decimal odds, comma separated <input class="f" id="a" value="1.50, 1.80, 2.10"></label> <label>Stake <input class="f" id="s" type="number" min="0" value="1000"></label></p><p id="ar" class="mono"></p><p class="mut">Every extra selection multiplies the odds but also the risk: one loss loses the whole bet.</p><h2>More free calculators</h2><ul><li><a href="margin-remover-calculator.html">Margin remover</a>: see the bookmaker margin and the fair chance of each outcome.</li><li><a href="asian-handicap-calculator.html">Asian handicap calculator</a>: half wins, pushes and returns.</li><li><a href="kelly-staking-calculator.html">Kelly criterion calculator</a>: a cautious stake from your own estimate.</li><li><a href="stake-size-calculator.html">Stake size calculator</a> and <a href="odds-converter.html">odds converter</a>.</li><li><a href="pick-lab.html">Pick Lab</a>: build a football slip to a target total and compare its layouts.</li></ul></div><script>(function(){var $=function(i){return document.getElementById(i)};function fr(d){var x=d-1;for(var b=1;b<=50;b++){var a=Math.round(x*b);if(Math.abs(a/b-x)<.005)return a+"/"+b}return x.toFixed(2)}function c1(){var d=+$("d").value;$("dr").textContent=d>1?"Fractional "+fr(d)+" · American "+(d>=2?"+"+Math.round((d-1)*100):Math.round(-100/(d-1)))+" · Implied chance "+(100/d).toFixed(1)+"%":"Enter odds above 1.00"}function c2(){var o=$("a").value.split(",").map(Number).filter(function(x){return x>1}),s=+$("s").value||0,t=o.reduce(function(p,x){return p*x},1);$("ar").textContent=o.length?o.length+" selections · combined odds "+t.toFixed(2)+" · return "+(t*s).toFixed(2)+" · profit "+(t*s-s).toFixed(2):"Enter odds above 1.00"}document.addEventListener("input",function(){c1();c2()});c1();c2()})()</script>`) });

const today = dstr(0);
// AI picker page: its widget is kept in ai-assistant.src.html and wrapped in the shared header, footer and tab bar here
{
  const src = fs.readFileSync('ai-assistant.src.html', 'utf8'), g = (re) => (src.match(re) || [])[1] || '';
  const style = g(/<style>([\s\S]*?)<\/style>/), ld = (src.match(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g) || []).join('');
  const heroEnd = src.indexOf('</section>', src.indexOf('<section class="ai-hero"')) + 10, mainEnd = src.indexOf('</main>');
  const inner = src.slice(heroEnd, mainEnd).replace(/<footer>[\s\S]*?<\/footer>/, '');
  const tail = src.slice(mainEnd + 7).replace(/<\/body>[\s\S]*$/, '').replace('slip.js"', `slip.js?v=${BUILD}"`);
  const alias = ':root{--g:var(--brand);--gi:#fff;--pu:var(--brand-d);--pk:var(--brand-soft)}.ai-hero{display:none}';
  page('ai-betting-assistant.html', { title: g(/<title>([\s\S]*?)<\/title>/).replace(/&amp;/g, '&'), desc: g(/<meta name="description" content="([^"]*)"/), h1: g(/<h1>([\s\S]*?)<\/h1>/), lead: g(/<p class="lead">([\s\S]*?)<\/p>/), crumb: 'AI Betting Assistant', eyebrow: g(/<p class="eyebrow">([\s\S]*?)<\/p>/),
    body: `<style>${alias}${style}</style>${ld}${inner}${tail}` });
  page('how-to-use-slip-builder.html', { title: 'How to Use the Football Slip Builder | ZurePick', desc: 'Build, check, change and track a football slip from 1.5 to 100 odds in five simple steps.', h1: 'How to use the <em>slip builder</em>', lead: 'Five steps from a number in your head to a slip you have checked.', crumb: 'Slip builder guide',
    body: '<div class="prose"><h2>1. Choose the day</h2><p>Today, Tomorrow, or Mixed for games from both.</p><h2>2. Set your odds and risk</h2><p>Slide to any number from 1.5 to 100, then pick Safe, Balanced or Bold.</p><h2>3. Read the chance</h2><p>The chance is for every game winning together. At 100 odds it is often under 1 in 100, so most slips that size lose.</p><h2>4. Change what you do not like</h2><p>Swap a game, remove it, or swap the weakest one. Removing a game lowers the total odds. Split slip divides the games into two or three shorter slips, each needing its own stake.</p><h2>5. Save and follow</h2><p>Saved slips stay in this browser and show Won, Lost or Waiting as our results update. Check prices in your betting app before you stake.</p><p><a href="ai-betting-assistant.html">Open the slip builder</a>. 18+ only.</p></div>' });
  // the picker has its own home-screen app entry, so its icon opens straight into it
  fs.writeFileSync('ai-betting-assistant.html', fs.readFileSync('ai-betting-assistant.html', 'utf8').replace('href="manifest.webmanifest"', 'href="ai-app.webmanifest"'));
}
if (!PAGES.includes('ai-betting-assistant.html')) PAGES.push('ai-betting-assistant.html');
// Include maintained static tools only when they are explicitly indexable and self-canonical.
for (const file of ['pick-lab.html']) {
  if (fs.existsSync(file) && isIndexableSelfCanonicalHtml(fs.readFileSync(file, 'utf8'), file, SITE) && !PAGES.includes(file)) PAGES.push(file);
}
// Only live, indexable pages go in the sitemap: a file must exist on disk and must not carry noindex.
const LIVE_INDEXABLE = (p) => {
  return fs.existsSync(p) && !/<meta\s+name="robots"[^>]*noindex/i.test(fs.readFileSync(p, 'utf8'));
};
fs.writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PAGES.filter((p) => p != 'football-predictions-today.html' && LIVE_INDEXABLE(p) && (!/^(prediction-|predictions-\d{4}-|weekly-review-\d{4}-|week-in-review-\d{4}-)/.test(p) || INDEXED_MATCH_PAGES.has(p))).map((p) => `<url><loc>${SITE}/${p == 'index.html' ? '' : p}</loc><lastmod>${MODS[p] || today}</lastmod></url>`).join('\n')}\n</urlset>\n`);
console.log('Sitemap dates (kept / moved / new): ' + JSON.stringify(applyHonestLastmod(process.cwd())));
fs.writeFileSync('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log('Built', PAGES.length, 'pages; history', HV.length, 'matches');
try { fs.writeFileSync('.built-files.json', JSON.stringify([...BUILT].sort())); } catch {}

await import('./fix-links.mjs');
