// The jackpot runs in two rounds a week: Monday-Wednesday and Thursday-Sunday (Lagos time).
// The current round's slip is saved in data/jackpot-round.json so that games which have kicked off stay on it,
// with their score and result, until the next round takes over.
import fs from 'node:fs';
import { TZ, MK, pick, state, jackpotSlip } from './render.js';
import { manualJackpotLegs, saveAutoJackpot } from './manual.mjs';
import { JACKPOT_MAX } from './overrides.mjs';

// The new round starts at 6am, so the last night's results are still on show after late games.
export const SWITCH_HOUR = 6;
const file = () => `${process.env.DATA_DIR || 'data'}/jackpot-round.json`;
const plus = (day, n) => new Date(Date.parse(day + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);

export function roundFor(now = Date.now()) {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(now - SWITCH_HOUR * 36e5);
  const dow = new Date(day + 'T12:00:00Z').getUTCDay(), mid = dow >= 1 && dow <= 3;
  const start = plus(day, mid ? 1 - dow : -((dow + 3) % 7));
  const days = Array.from({ length: mid ? 3 : 4 }, (_, i) => plus(start, i));
  return { start, days, mid, label: mid ? 'Monday to Wednesday' : 'Thursday to Sunday', span: mid ? 'Mon – Wed' : 'Thu – Sun' };
}

const keep = ({ id, d, h, a, lg, st, sc, el }) => ({ id, d, h, a, lg, st, sc, el });

export function jackpotRound(snaps, now = Date.now()) {
  const round = roundFor(now), pool = round.days.flatMap((d) => snaps[d] || []);
  const byId = new Map(Object.keys(snaps).sort().flatMap((d) => snaps[d]).map((m) => [String(m.id), m]));
  let saved = null; try { saved = JSON.parse(fs.readFileSync(file(), 'utf8')); } catch {}
  // saved legs, refreshed with the newest score for each game
  const old = (saved?.start === round.start ? saved.legs : []).filter((x) => MK[x.k]).map((x) => ({ ...x, m: byId.get(String(x.m.id)) || x.m }));
  const isOpen = (m, n) => state(m, n).k == 'ns';
  const started = old.filter((x) => Date.parse(x.m.d) <= now || !isOpen(x.m, now));
  const hand = manualJackpotLegs(pool, now, { isOpen, pick });
  let legs;
  if (hand) legs = [...started, ...hand.filter((x) => !started.some((s) => String(s.m.id) === String(x.m.id)))];
  else if (started.length) legs = old; // the round is under way: the slip is fixed
  else {
    // Weekend: skip games before 3pm on Thursday, so the slip is not fixed before Sunday's odds are in (odds arrive about 3 days ahead).
    const from = round.mid ? 0 : Date.parse(round.start + 'T15:00:00+01:00');
    legs = jackpotSlip(pool.filter((m) => Date.parse(m.d) >= from), now, round.mid ? [13, 10, 8, 6] : [13, 10])?.legs || old;
  }
  legs = legs.slice(0, JACKPOT_MAX).sort((a, b) => Date.parse(a.m.d) - Date.parse(b.m.d));
  const stored = legs.map((x) => ({ k: x.k, i: x.i, od: x.od, c: x.c, m: keep(x.m) }));
  fs.mkdirSync(process.env.DATA_DIR || 'data', { recursive: true });
  fs.writeFileSync(file(), JSON.stringify({ start: round.start, legs: stored }) + '\n');
  const slip = legs.length ? { legs, od: legs.reduce((t, x) => t * x.od, 1), pr: legs.reduce((t, x) => t * x.c / 100, 1), minC: Math.min(...legs.map((x) => x.c)) } : null;
  saveAutoJackpot(slip);
  return { round, slip };
}
