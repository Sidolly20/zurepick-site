// Midweek, late-night and streak pages. Called once from build-pages.mjs.
import { cornerModel } from './corners.mjs';
import { crest } from './notes-pages.mjs';
const LATE_FROM = 22, LATE_TO = 5; // late-night window in Nigeria time (WAT)

export async function morePages({ page, board, snapFor, dstr, nice, TZ, RES, teamKey, esc, settled }) {
  const empty = (t) => `<div class="empty">${t}</div>`;
  const list = (ms, none) => (ms.length ? board(ms, 'mix', { max: 100 }) : empty(none));
  const prose = (h, p) => `<div class="prose"><h2>${h}</h2>${p.map((x) => `<p>${x}</p>`).join('')}</div>`;
  const hour = (d) => +new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(new Date(d));

  const PCSS = '<style>.mp-nav{display:flex;gap:8px;overflow-x:auto;margin:16px 0}.mp-nav a{flex:none;padding:8px 14px;border:1px solid var(--line);border-radius:999px;font-size:13px;font-weight:700;color:var(--ink);text-decoration:none}.mp-nav a[aria-current]{background:var(--ink);color:var(--bg)}'
    + '.mp-l{list-style:none;margin:10px 0 16px;padding:0;border:1px solid var(--line);border-radius:14px;overflow:hidden}.mp-l li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;padding:14px;margin:0}.mp-l li+li{border-top:1px solid var(--line)}'
    + '.mp-t{display:flex;align-items:center;gap:8px;font-weight:700;line-height:1.3;margin:0 0 4px}.mp-l small{display:block;color:var(--mut);font-size:12px;line-height:1.5}.mp-n{text-align:right}.mp-n strong{display:block;font-size:28px;line-height:1;color:var(--ac)}'
    + '.mp-d{display:flex;flex-wrap:wrap;gap:3px;margin:6px 0}.mp-d i{font:700 11px/1 var(--fn,inherit);font-style:normal;padding:4px 5px;border-radius:5px;background:var(--soft);border:1px solid var(--line)}'
    + '.mp-p{display:flex;gap:6px}.mp-p span{min-width:58px;padding:6px 8px;border:1px solid var(--line);border-radius:8px;text-align:center;font-weight:800}.mp-p small{font-weight:500}.mp-l+details{margin:-6px 0 20px}.mp-l+details summary{cursor:pointer;font-weight:700;color:var(--ac)}</style>';
  const nav = (cur) => `<nav class="mp-nav" aria-label="More predictions">${[['midweek-predictions.html', 'Midweek'], ['late-night-games.html', 'Late night'], ['football-winning-streaks.html', 'Winning streaks'], ['team-scoring-streaks.html', 'Scoring streaks'], ['corners-predictions.html', 'Corners']].map(([h, t]) => `<a href="${h}"${h === cur ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`;
  // first 8 rows show, the rest sit behind a tap
  const rowsOf = (li) => `<ul class="mp-l">${li.slice(0, 8).join('')}</ul>` + (li.length > 8 ? `<details><summary>Show ${li.length - 8} more</summary><ul class="mp-l">${li.slice(8).join('')}</ul></details>` : '');
  const kp = (...a) => a;

  // Midweek = Tuesday to Thursday. Shows what is left of this week's, or next week's from Friday.
  const dow = (o) => new Date(dstr(o) + 'T12:00:00Z').getUTCDay(), isMid = (o) => dow(o) >= 2 && dow(o) <= 4;
  let s = 0; while (!isMid(s)) s++;
  const offs = []; for (let o = s; isMid(o); o++) offs.push(o);
  page('midweek-predictions.html', {
    title: 'Midweek Football Predictions: Tuesday to Thursday', desc: 'Free midweek football predictions for Tuesday, Wednesday and Thursday, with odds, win chance and kick-off times in Nigeria time.',
    h1: 'Midweek football <em>predictions</em>', lead: 'Tuesday to Thursday games, with kick-off times in Nigeria time.', crumb: 'Midweek predictions',
    kp: kp([offs.flatMap(snapFor).length || '–', 'Fixtures'], [offs.length, offs.length === 1 ? 'Day' : 'Days']),
    faq: [['Which days count as midweek?', 'Tuesday, Wednesday and Thursday, using Nigeria time.'], ['When does next week’s list appear?', 'From Friday the page moves on to the next Tuesday to Thursday, as far as our fixture data reaches.']],
    learn: ['how-to-read-football-form', 'how-to-read-football-odds', 'betting-bankroll-and-staking'],
    body: `${PCSS}${nav('midweek-predictions.html')}<div class="wk">${offs.map((o) => `<h2 class="dh">${nice(o)}</h2>${list(snapFor(o), 'Fixtures for this day are not in our data yet.')}`).join('')}</div>`
      + prose('Before you pick a midweek game', ['Teams often rotate players between weekend matches, especially in cup ties. Check the team news close to kick-off.']),
  });

  const tonight = snapFor(0).filter((m) => hour(m.d) >= LATE_FROM), after = snapFor(1).filter((m) => hour(m.d) < LATE_TO);
  page('late-night-games.html', {
    title: 'Late Night Football Predictions Tonight (WAT)', desc: 'Predictions for games kicking off from 10pm to 5am Nigeria time, with odds and win chance.',
    h1: 'Late night football <em>predictions</em>', lead: 'Games kicking off between 10pm tonight and 5am tomorrow, Nigeria time.', crumb: 'Late night predictions',
    kp: kp([tonight.length, 'Before midnight'], [after.length, 'After midnight']),
    faq: [['What counts as a late night game?', 'Any match kicking off from 10pm to 5am Nigeria time (WAT).'], ['Why is the list empty on some nights?', 'Not every night has late fixtures in our data. When that happens we show the next late kick-offs we have.']],
    learn: ['how-to-read-football-odds', 'how-to-read-football-form', 'betting-bankroll-and-staking'],
    body: `${PCSS}${nav('late-night-games.html')}<div class="wk">${tonight.length || after.length
      ? `<h2 class="dh">Tonight from 10pm</h2>${list(tonight, 'No late games tonight in our data.')}<h2 class="dh">After midnight</h2>${list(after, 'No early-hours games in our data.')}`
      : `<h2 class="dh">Next late kick-offs</h2>${list([1, 2, 3, 4].flatMap(snapFor).filter((m) => (hour(m.d) >= LATE_FROM || hour(m.d) < LATE_TO) && Date.parse(m.d) > Date.now()).slice(0, 20), 'No late games tonight, or in the next few days of our data.')}`}</div>`
      + prose('About late kick-offs', ['Many of these games are played in the Americas, where the evening there is already past midnight in Nigeria.']),
  });

  // ---- streaks, counted from the results we track ----
  const T = {};
  for (const [d, h, a, x, y] of Object.values(RES).sort((p, q) => p[0].localeCompare(q[0]))) {
    for (const [t, opp, f, c] of [[h, a, +x, +y], [a, h, +y, +x]]) {
      const r = (T[teamKey(t)] ??= []), last = r.at(-1);
      // the same match from two feeds can sit on neighbouring dates: count it once
      if (last && last.opp === teamKey(opp) && Date.parse(d) - Date.parse(last.d) <= 864e5) continue;
      r.push({ d, opp: teamKey(opp), f, c, on: opp });
    }
  }
  // a gap of over 30 days means games are missing (or a season break), so the run stops there
  const run = (r, ok) => { let n = 0; while (n < r.length && ok(r[r.length - 1 - n]) && (!n || Date.parse(r[r.length - n].d) - Date.parse(r[r.length - 1 - n].d) <= 30 * 864e5)) n++; return n; };
  const next = new Map(); // teams with a game still to play in the next four days
  for (const o of [0, 1, 2, 3]) for (const m of snapFor(o)) {
    if (settled(m) || Date.parse(m.d) < Date.now()) continue;
    for (const [t, vs] of [[m.h, m.a], [m.a, m.h]]) if (!next.has(teamKey(t))) next.set(teamKey(t), { t, vs, lg: m.lg, d: m.d });
  }
  const day = (d) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(d));
  const streaks = (ok, min, soon) => [...next].filter(([, n]) => !soon || dstr(1) >= new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(n.d))).map(([k, n]) => {
    const r = T[k] || [], fresh = r.length && Date.now() - Date.parse(r.at(-1).d) < 45 * 864e5;
    const len = fresh ? run(r, ok) : 0;
    return { ...n, n: len, last: len ? r.slice(-Math.min(len, 6)) : [] };
  }).filter((x) => x.n >= min).sort((a, b) => b.n - a.n || a.d.localeCompare(b.d)).slice(0, 15);
  const srow = (x) => `<li><div><p class="mp-t">${crest(x.t, esc)}${esc(x.t)}</p><small>${esc(x.lg)}</small><div class="mp-d">${x.last.map((g) => `<i title="v ${esc(g.on)}">${g.f}–${g.c}</i>`).join('')}</div><small>Next: ${esc(x.vs)} · ${day(x.d)}</small></div><div class="mp-n"><strong>${x.n}</strong><small>in a row</small></div></li>`;
  const block = (id, title, ok, min, soon) => {
    const rows = streaks(ok, min, soon);
    return { id, title, n: rows.length, top: rows[0]?.n || 0, html: `<h2 class="dh" id="${id}">${title}</h2>` + (rows.length ? rowsOf(rows.map(srow)) : `<div class="empty">No team playing ${soon ? 'today or tomorrow' : 'in the next four days'} has a run of ${min} or more.</div>`) };
  };
  const note = '<div class="prose"><h2>How to read a run</h2><p>The small scores are the latest games in the run, oldest first, with the team’s goals shown first. Runs count only the results we track, so a cup game we do not cover is not included. A run describes the past and does not mean the next game will follow it.</p></div>';
  const streakPage = (file, o, blocks) => page(file, { ...o,
    kp: kp([blocks.reduce((s, b) => s + b.n, 0), 'Runs listed'], [Math.max(0, ...blocks.map((b) => b.top)) || '–', 'Longest run']),
    faq: [['How is a streak counted?', 'Back from a team’s most recent tracked result until the first game that breaks the run.'], ['Does a long streak make the next result likely?', 'No. It tells you what has happened. Check team news and the odds before you decide.']],
    learn: ['how-to-read-football-form', 'over-under-goals-betting-explained', 'betting-bankroll-and-staking'],
    body: `${PCSS}${nav(file)}<nav class="mp-nav" aria-label="Jump to a list">${blocks.map((b) => `<a href="#${b.id}">${b.title} (${b.n})</a>`).join('')}</nav>${blocks.map((b) => b.html).join('')}${note}`,
  });
  streakPage('football-winning-streaks.html', {
    title: 'Football Teams on a Winning Streak or Unbeaten Run', desc: 'Teams on a winning streak or unbeaten run that play in the next four days, counted from our tracked results.',
    h1: 'Winning and unbeaten <em>streaks</em>', lead: 'Teams in form that play in the next four days.', crumb: 'Winning streaks',
  }, [block('wins', 'Winning streaks', (g) => g.f > g.c, 3), block('unbeaten', 'Unbeaten runs', (g) => g.f >= g.c, 5)]);
  streakPage('team-scoring-streaks.html', {
    title: 'Team Scoring Streaks: Over 1.5, Over 2.5 and BTTS', desc: 'Teams playing today or tomorrow on a run of Over 1.5 goals, Over 2.5 goals or both teams to score.',
    h1: 'Team scoring <em>streaks</em>', lead: 'Over 1.5, Over 2.5 and both-teams-to-score runs for teams playing today or tomorrow.', crumb: 'Scoring streaks',
  }, [block('o15', 'Over 1.5', (g) => g.f + g.c > 1, 4, true), block('o25', 'Over 2.5', (g) => g.f + g.c > 2, 4, true), block('btts', 'Both score', (g) => g.f > 0 && g.c > 0, 4, true)]);

  const when = (d) => `${day(d)}, ${new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(d))}`;
  // ---- corners ----
  const model = await cornerModel(teamKey);
  const picks = []; // for the home page row
  const days = [0, 1, 2, 3].map((o) => {
    const rows = snapFor(o).filter((m) => !settled(m) && Date.parse(m.d) > Date.now()).map((m) => ({ m, c: model(m) })).filter((x) => x.c && x.c.o85 >= 0.6).sort((a, b) => b.c.o85 - a.c.o85);
    picks.push(...rows);
    const pc = (p) => (p >= 0.6 ? `${Math.round(p * 100)}%` : '–');
    return rows.length ? `<h2 class="dh">${nice(o)}</h2>` + rowsOf(rows.map(({ m, c }) => `<li><div><p class="mp-t">${crest(m.h, esc)}${esc(m.h)}</p><p class="mp-t">${crest(m.a, esc)}${esc(m.a)}</p><small>${esc(m.lg)} · ${when(m.d)} · expected ${c.total.toFixed(1)}</small></div><div class="mp-p"><span>${pc(c.o85)}<small>Over 8.5</small></span><span>${pc(c.o95)}<small>Over 9.5</small></span></div></li>`)) : '';
  }).join('');
  page('corners-predictions.html', {
    title: 'Corner Predictions Today: Over 8.5 and Over 9.5 Corners', desc: 'Free Over 8.5 and Over 9.5 corner predictions for the Premier League, Championship, La Liga, Serie A, Bundesliga and Ligue 1.',
    h1: 'Corner <em>predictions</em>', lead: 'Over 8.5 and Over 9.5 corners for today and the next three days.', crumb: 'Corner predictions',
    kp: kp([picks.length || '–', 'Matches'], [picks.length ? `${Math.round(Math.max(...picks.map((x) => x.c.o85)) * 100)}%` : '–', 'Top over 8.5']),
    faq: [['What does over 8.5 corners mean?', 'The bet wins if the match has nine or more corners in total.'], ['Are the percentages bookmaker odds?', 'No. They are model estimates built from this season’s corner counts.']],
    learn: ['how-to-read-football-form', 'over-under-goals-betting-explained', 'betting-bankroll-and-staking'],
    body: `${PCSS}${nav('corners-predictions.html')}${days || '<div class="empty">No match in our six covered leagues reaches 60% right now.</div>'}<div class="prose"><h2>How these are worked out</h2><p>Model Estimate, not bookmaker odds. We start from the league’s average corners this season and adjust it a little for the home side’s last 10 home games and the away side’s last 10 away games. Corners are hard to predict, so treat these as a guide. Only chances of 60% or more are shown. <a href="corners-betting-explained.html">How corner betting works</a></p></div>`,
  });

  // ---- home page rows (returned to build-pages.mjs; an empty row is left out) ----
  const card = (href, top, name, big, label, foot) => `<a class="hr-c" href="${href}"><small>${esc(top)}</small><b class="hr-n">${esc(name)}</b><span class="hr-v">${big ? `<strong>${big}</strong> ` : ''}${label}</span><small>${esc(foot)}</small></a>`;
  const row = (title, href, cards) => (cards.length ? `<section class="hr"><h2>${title}</h2><div class="hr-t" tabindex="0" role="group" aria-label="${title}">${cards.join('')}<a class="hr-c hr-all" href="${href}">See all</a></div></section>` : '');

  const corners = picks.slice(0, 10).map(({ m, c }) => card('corners-predictions.html', m.lg, `${m.h} v ${m.a}`, `${Math.round(c.o85 * 100)}%`, `over 8.5 corners<br>${c.total.toFixed(1)} expected`, when(m.d)));

  const best = new Map(); // one card per team: its longest scoring run
  for (const [what, ok] of [['over 1.5 goals', (g) => g.f + g.c > 1], ['over 2.5 goals', (g) => g.f + g.c > 2], ['both teams scored', (g) => g.f > 0 && g.c > 0]])
    for (const x of streaks(ok, 4, true)) if (!best.has(x.t) || best.get(x.t).n < x.n) best.set(x.t, { ...x, what });
  const scoring = [...best.values()].sort((a, b) => b.n - a.n).slice(0, 10).map((x) => card('team-scoring-streaks.html', x.lg, x.t, x.n, `in a row<br>${x.what}`, `Next: ${x.vs}, ${day(x.d)}`));
  const winning = streaks((g) => g.f > g.c, 3).slice(0, 10).map((x) => card('football-winning-streaks.html', x.lg, x.t, x.n, 'wins<br>in a row', `Next: ${x.vs}, ${day(x.d)}`));
  const late = [...tonight, ...after].filter((m) => !settled(m) && Date.parse(m.d) > Date.now()).slice(0, 10).map((m) => card('late-night-games.html', m.lg, `${m.h} v ${m.a}`, '', 'Late kick-off', when(m.d)));

  const rows = row('Corner picks', 'corners-predictions.html', corners) + row('Scoring streaks', 'team-scoring-streaks.html', scoring)
    + row('Winning streaks', 'football-winning-streaks.html', winning) + row('Late-night games', 'late-night-games.html', late);
  const css = '.hr{margin:28px 0;min-width:0}.hr h2{margin:0 0 10px}.hr-t{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:8px;overscroll-behavior-x:contain}'
    + '.hr-c{flex:0 0 min(72%,230px);scroll-snap-align:start;display:flex;flex-direction:column;gap:8px;padding:14px;border:1px solid var(--line);border-radius:14px;background:var(--soft);color:var(--ink);text-decoration:none;overflow-wrap:anywhere}'
    + '.hr-c small{color:var(--mut);font-size:12px}.hr-c small:last-child{margin-top:auto}.hr-n{font-size:15px;line-height:1.3}.hr-v{display:flex;align-items:center;gap:8px;font-size:13px;line-height:1.3}.hr-v strong{font-size:28px;color:var(--ac)}'
    + '.hr-all{flex-basis:120px;justify-content:center;align-items:center;font-weight:700;color:var(--ac)}.hr-mid{margin:0 0 28px}';
  return `<style>${css}</style>${rows}<p class="hr-mid"><a href="midweek-predictions.html">Midweek predictions</a></p>`;
}
