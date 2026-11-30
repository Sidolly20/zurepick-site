// The jackpot page has two slips side by side in time: Monday-Wednesday and Thursday-Sunday (Lagos time).
// Both are saved in data/jackpot-round.json. Games which have kicked off stay on their slip with score and result,
// until that slip's next round has enough priced games to replace it.
import fs from 'node:fs';
import { TZ, MK, pick, state, jackpotSlip } from './render.js';
import { manualJackpotLegs, saveAutoJackpot } from './manual.mjs';
import { JACKPOT_MAX } from './overrides.mjs';

// A round counts as running until 6am the morning after its last day, so late results are still shown.
export const SWITCH_HOUR = 6;
const file = () => `${process.env.DATA_DIR || 'data'}/jackpot-round.json`;
const plus = (day, n) => new Date(Date.parse(day + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);

const dayName = (day) => new Date(day + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
function makeRound(start, mid) {
  const days = Array.from({ length: mid ? 3 : 4 }, (_, i) => plus(start, i));
  return { start, days, mid, label: mid ? 'Monday to Wednesday' : 'Thursday to Sunday', span: mid ? 'Mon – Wed' : 'Thu – Sun', dates: `${dayName(days[0])} to ${dayName(days.at(-1))}` };
}
// The midweek and weekend rounds that are running now or come next, midweek first.
export function roundsFor(now = Date.now()) {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(now - SWITCH_HOUR * 36e5);
  const dow = new Date(day + 'T12:00:00Z').getUTCDay(), midNow = dow >= 1 && dow <= 3;
  const monday = plus(day, -((dow + 6) % 7));
  return [
    { ...makeRound(midNow ? monday : plus(monday, 7), true), running: midNow },
    { ...makeRound(plus(monday, 3), false), running: !midNow },
  ];
}

const keep = ({ id, d, h, a, lg, st, sc, el }) => ({ id, d, h, a, lg, st, sc, el });
const isOpen = (m, n) => state(m, n).k == 'ns';

// One round's legs. old = the legs already saved for this same round.
function legsFor(round, pool, old, now) {
  const started = old.filter((x) => Date.parse(x.m.d) <= now || !isOpen(x.m, now));
  const hand = manualJackpotLegs(pool, now, { isOpen, pick });
  let legs;
  if (hand) legs = [...started, ...hand.filter((x) => !started.some((s) => String(s.m.id) === String(x.m.id)))];
  else if (started.length) legs = old; // the round is under way: the slip is fixed
  else {
    // Weekend: skip games before 3pm on Thursday, so the slip is not fixed before Sunday's odds are in (odds arrive about 3 days ahead).
    const from = round.mid ? 0 : Date.parse(round.start + 'T15:00:00+01:00');
    legs = jackpotSlip(pool.filter((m) => Date.parse(m.d) >= from), now, [13, 10, 8, 6])?.legs || old;
  }
  return legs.slice(0, JACKPOT_MAX).sort((a, b) => Date.parse(a.m.d) - Date.parse(b.m.d));
}

export function jackpotRounds(snaps, now = Date.now()) {
  const byId = new Map(Object.keys(snaps).sort().flatMap((d) => snaps[d]).map((m) => [String(m.id), m]));
  let saved = {}; try { saved = JSON.parse(fs.readFileSync(file(), 'utf8')); } catch {}
  // a file written by the earlier one-slip version
  if (saved.start) saved = { [new Date(saved.start + 'T12:00:00Z').getUTCDay() == 1 ? 'mid' : 'wkd']: saved };
  // saved legs, refreshed with the newest score for each game
  const fresh = (legs) => (legs || []).filter((x) => MK[x.k]).map((x) => ({ ...x, m: byId.get(String(x.m.id)) || x.m }));
  const out = [], store = {};
  for (const next of roundsFor(now)) {
    const key = next.mid ? 'mid' : 'wkd', prev = saved[key];
    const same = prev?.start === next.start;
    let round = next, legs = legsFor(next, next.days.flatMap((d) => snaps[d] || []), same ? fresh(prev.legs) : [], now);
    // not enough games for the coming round yet: keep showing the last round and its results
    if (!legs.length && !next.running && prev && !same) { round = { ...makeRound(prev.start, next.mid), running: false }; legs = fresh(prev.legs); }
    if (legs.length) store[key] = { start: round.start, legs: legs.map((x) => ({ k: x.k, i: x.i, od: x.od, c: x.c, m: keep(x.m) })) };
    else if (prev) store[key] = prev;
    const slip = legs.length ? { legs, od: legs.reduce((t, x) => t * x.od, 1), pr: legs.reduce((t, x) => t * x.c / 100, 1), minC: Math.min(...legs.map((x) => x.c)) } : null;
    out.push({ round, slip });
  }
  fs.mkdirSync(process.env.DATA_DIR || 'data', { recursive: true });
  fs.writeFileSync(file(), JSON.stringify(store) + '\n');
  // the admin edits one list: the running round's games
  saveAutoJackpot((out.find((x) => x.round.running) || out[0]).slip);
  return out;
}
