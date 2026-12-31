// Midweek, late-night and streak pages. Called once from build-pages.mjs.
import { cornerModel } from './corners.mjs';
const LATE_FROM = 22, LATE_TO = 5; // late-night window in Nigeria time (WAT)

export async function morePages({ page, board, snapFor, dstr, nice, TZ, RES, teamKey, esc, settled }) {
  const empty = (t) => `<div class="empty">${t}</div>`;
  const list = (ms, none) => (ms.length ? board(ms, 'mix', { max: 100 }) : empty(none));
  const prose = (h, p) => `<div class="prose"><h2>${h}</h2>${p.map((x) => `<p>${x}</p>`).join('')}</div>`;
  const hour = (d) => +new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(new Date(d));

  // Midweek = Tuesday to Thursday. Shows what is left of this week's, or next week's from Friday.
  const dow = (o) => new Date(dstr(o) + 'T12:00:00Z').getUTCDay(), isMid = (o) => dow(o) >= 2 && dow(o) <= 4;
  let s = 0; while (!isMid(s)) s++;
  const offs = []; for (let o = s; isMid(o); o++) offs.push(o);
  page('midweek-predictions.html', {
    title: 'Midweek Football Predictions: Tuesday to Thursday', desc: 'Free midweek football predictions for Tuesday, Wednesday and Thursday, with odds, win chance and kick-off times in Nigeria time.',
    h1: 'Midweek football <em>predictions</em>', lead: 'Tuesday to Thursday games, with kick-off times in Nigeria time.', crumb: 'Midweek predictions',
    body: `<div class="wk">${offs.map((o) => `<h2 class="dh">${nice(o)}</h2>${list(snapFor(o), 'Fixtures for this day are not in our data yet.')}`).join('')}</div>`
      + prose('Before you pick a midweek game', ['Teams often rotate players between weekend matches, especially in cup ties. Check the team news close to kick-off.']),
  });

  const tonight = snapFor(0).filter((m) => hour(m.d) >= LATE_FROM), after = snapFor(1).filter((m) => hour(m.d) < LATE_TO);
  page('late-night-games.html', {
    title: 'Late Night Football Predictions Tonight (WAT)', desc: 'Predictions for games kicking off from 10pm to 5am Nigeria time, with odds and win chance.',
    h1: 'Late night football <em>predictions</em>', lead: 'Games kicking off between 10pm tonight and 5am tomorrow, Nigeria time.', crumb: 'Late night predictions',
    body: `<div class="wk"><h2 class="dh">Tonight from 10pm</h2>${list(tonight, 'No late games tonight in our data.')}<h2 class="dh">After midnight</h2>${list(after, 'No early-hours games in our data.')}</div>`
      + prose('About late kick-offs', ['Many of these games are played in the Americas, where the evening there is already past midnight in Nigeria.']),
  });

  // ---- streaks, counted from the results we track ----
  const T = {};
  for (const [d, h, a, x, y] of Object.values(RES).sort((p, q) => p[0].localeCompare(q[0]))) {
    for (const [t, opp, f, c] of [[h, a, +x, +y], [a, h, +y, +x]]) {
      const r = (T[teamKey(t)] ??= []), last = r.at(-1);
      // the same match from two feeds can sit on neighbouring dates: count it once
      if (last && last.opp === teamKey(opp) && Date.parse(d) - Date.parse(last.d) <= 864e5) continue;
      r.push({ d, opp: teamKey(opp), f, c });
    }
  }
  const run = (r, ok) => { let n = 0; while (n < r.length && ok(r[r.length - 1 - n])) n++; return n; };
  const next = new Map(); // teams with a game still to play in the next four days
  for (const o of [0, 1, 2, 3]) for (const m of snapFor(o)) {
    if (settled(m) || Date.parse(m.d) < Date.now()) continue;
    for (const [t, vs] of [[m.h, m.a], [m.a, m.h]]) if (!next.has(teamKey(t))) next.set(teamKey(t), { t, vs, lg: m.lg, d: m.d });
  }
  const day = (d) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(d));
  const table = (title, ok, min, soon) => {
    const rows = [...next].filter(([, n]) => !soon || dstr(1) >= new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(n.d))).map(([k, n]) => {
      const r = T[k] || [], fresh = r.length && Date.now() - Date.parse(r.at(-1).d) < 45 * 864e5;
      return { ...n, n: fresh ? run(r, ok) : 0 };
    }).filter((x) => x.n >= min).sort((a, b) => b.n - a.n || a.d.localeCompare(b.d)).slice(0, 15);
    return `<h2>${title}</h2>` + (rows.length
      ? `<div class="sc st"><table><thead><tr><th>Team</th><th>Run</th><th>Next game</th></tr></thead><tbody>${rows.map((x) => `<tr><td>${esc(x.t)}<br><small>${esc(x.lg)}</small></td><td>${x.n}</td><td>${esc(x.vs)}<br><small>${day(x.d)}</small></td></tr>`).join('')}</tbody></table></div>`
      : `<p>No team playing ${soon ? 'today or tomorrow' : 'in the next four days'} has a run of ${min} or more.</p>`);
  };
  const note = '<p>Runs count only the results we track, so a cup game we do not cover is not included. A run describes the past and does not mean the next game will follow it.</p>';
  page('football-winning-streaks.html', {
    title: 'Football Teams on a Winning Streak or Unbeaten Run', desc: 'Teams on a winning streak or unbeaten run that play in the next four days, counted from our tracked results.',
    h1: 'Winning and unbeaten <em>streaks</em>', lead: 'Teams in form that play in the next four days.', crumb: 'Winning streaks',
    body: `<style>.st th,.st td{text-align:left}</style><div class="prose">${table('Winning streaks', (g) => g.f > g.c, 3)}${table('Unbeaten runs', (g) => g.f >= g.c, 5)}${note}<p><a href="team-scoring-streaks.html">See scoring streaks</a></p></div>`,
  });
  page('team-scoring-streaks.html', {
    title: 'Team Scoring Streaks: Over 1.5, Over 2.5 and BTTS', desc: 'Teams playing today or tomorrow on a run of Over 1.5 goals, Over 2.5 goals or both teams to score.',
    h1: 'Team scoring <em>streaks</em>', lead: 'Over 1.5, Over 2.5 and both-teams-to-score runs for teams playing today or tomorrow.', crumb: 'Scoring streaks',
    body: `<style>.st th,.st td{text-align:left}</style><div class="prose">${table('Over 1.5 goals in a row', (g) => g.f + g.c > 1, 4, true)}${table('Over 2.5 goals in a row', (g) => g.f + g.c > 2, 4, true)}${table('Both teams scored in a row', (g) => g.f > 0 && g.c > 0, 4, true)}${note}<p><a href="football-winning-streaks.html">See winning streaks</a></p></div>`,
  });

  // ---- corners ----
  const model = await cornerModel(teamKey);
  const days = [0, 1, 2, 3].map((o) => {
    const rows = snapFor(o).filter((m) => !settled(m) && Date.parse(m.d) > Date.now()).map((m) => ({ m, c: model(m) })).filter((x) => x.c && x.c.o85 >= 0.6).sort((a, b) => b.c.o85 - a.c.o85);
    const pc = (p) => (p >= 0.6 ? `${Math.round(p * 100)}%` : '–');
    return rows.length ? `<h2>${nice(o)}</h2><div class="sc st"><table><thead><tr><th>Match</th><th>Over 8.5</th><th>Over 9.5</th></tr></thead><tbody>${rows.map(({ m, c }) => `<tr><td>${esc(m.h)} v ${esc(m.a)}<br><small>${esc(m.lg)} · expected ${c.total.toFixed(1)}</small></td><td>${pc(c.o85)}</td><td>${pc(c.o95)}</td></tr>`).join('')}</tbody></table></div>` : '';
  }).join('');
  page('corners-predictions.html', {
    title: 'Corner Predictions Today: Over 8.5 and Over 9.5 Corners', desc: 'Free Over 8.5 and Over 9.5 corner predictions for the Premier League, Championship, La Liga, Serie A, Bundesliga and Ligue 1.',
    h1: 'Corner <em>predictions</em>', lead: 'Over 8.5 and Over 9.5 corners for today and the next three days.', crumb: 'Corner predictions',
    body: `<style>.st th,.st td{text-align:left}</style><div class="prose">${days || '<p>No match in our six covered leagues reaches 60% right now.</p>'}<h2>How these are worked out</h2><p>Model Estimate, not bookmaker odds. We use corners won and conceded in the home side’s last 10 home games and the away side’s last 10 away games, this season. Only chances of 60% or more are shown. <a href="corners-betting-explained.html">How corner betting works</a></p></div>`,
  });
}
