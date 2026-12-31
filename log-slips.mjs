// Records every slip leg the site shows (2, 3 and 5 odds), and locks the day's 2, 3, 5 and 10 odds slips, so Telegram results can grade it later.
// Runs in update.yml before build-pages.mjs. Each leg is kept the first time it appears, so replacements are logged too.
import fs from 'node:fs';
import { combos, slipList } from './render.js';
import { locks, setLocks, LOCK_FILE } from './slip-lock.mjs';
import { manual, legPrice } from './manual.mjs';
import { handpickCombo, isHandpick } from './overrides.mjs';

const TZ = 'Africa/Lagos', FILE = 'data/slip-log.json', KEEP_DAYS = 60;
const dayOf = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(t);
const day = (o = 0) => dayOf(Date.now() + o * 864e5);
const load = (d) => { try { return JSON.parse(fs.readFileSync(`data/${d}.json`, 'utf8')).matches || []; } catch { return []; } };

// Lock today's slips from 06:00 Lagos time. A locked slip only changes if you handpick it in the admin.
const LOCK_HOUR = 6, KEEP_LOCKS = 14;
function lockToday(now) {
  const today = dayOf(now), hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(now));
  if (hour < LOCK_HOUR) return;
  const all = locks(), L = all.days[today] || { lockedAt: new Date(now).toISOString(), slips: {} };
  const todayMs = load(day()), both = [...todayMs, ...load(day(1))], o = manual();
  for (const T of [2, 3, 5, 10]) {
    const hp = isHandpick(o, T, today) ? JSON.stringify(o.slips[T][today]) : '';
    if (L.slips[T] && L.slips[T].hp === hp) continue;
    let c = hp ? handpickCombo(o, T, today, both, legPrice) : slipList(todayMs, now, T)[0];
    // Not enough games left today: fill from today and tomorrow together.
    if (!hp && (!c || c.od < T)) c = combos(both, now, false, [[T, T === 10 ? 5 : T === 5 ? 6 : T === 3 ? 5 : 4, T === 10 ? { minOd: 1.45 } : undefined]])[0];
    // Still short in the morning: wait for more odds. From midday, lock the best there is.
    if (!c?.legs.length || (!hp && c.od < T && hour < 12)) continue;
    const legs = c.legs.map(({ m, k, i, od, c }) => ({ k, i, od, c, m: { id: m.id, h: m.h, a: m.a, lg: m.lg, d: m.d, st: m.st, sc: m.sc } }));
    L.slips[T] = { hp, od: c.od, chance: c.chance, minC: c.minC ?? Math.min(...legs.map((x) => x.c)), legs };
  }
  all.days[today] = L;
  for (const d of Object.keys(all.days)) if (d < day(-KEEP_LOCKS)) delete all.days[d];
  fs.writeFileSync(LOCK_FILE(), JSON.stringify(all));
  setLocks(all);
}

let log = { legs: [] };
try { log = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch {}
const seen = new Set(log.legs.map((x) => x.key));
const now = Date.now();
// A locked slip is read from today's lock. Before 06:00 the slips are not locked yet.
lockToday(now);
const ms = [...load(day()), ...load(day(1))];
let added = 0;
for (const c of slipList(ms, now)) {
  for (const x of c.legs) {
    const key = `${c.target}|${x.m.id}|${x.k}|${x.i}`;
    if (seen.has(key)) continue;
    seen.add(key); added++;
    log.legs.push({ key, target: c.target, id: x.m.id, date: dayOf(Date.parse(x.m.d)), k: x.k, i: x.i, od: x.od, c: x.c, added: new Date(now).toISOString() });
  }
}
const oldest = day(-KEEP_DAYS);
log.legs = log.legs.filter((x) => x.date >= oldest);
fs.writeFileSync(FILE, JSON.stringify(log));
console.log(`slip log: ${added} new leg(s), ${log.legs.length} kept`);
