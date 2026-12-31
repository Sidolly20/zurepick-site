// Posts to your Telegram channel: today's slips (morning), a results recap (night) or the weekly summary (Monday).
// Needs two secrets: TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID. Without them it does nothing.
import fs from 'node:fs';
import { combos, pick, won, settled, MK, MIN, hm, slipList } from './render.js';
import { renderZpCard } from './zp-card.mjs';
import path from 'node:path';
import { broadcast, stripHtml } from './social.mjs';
const MODE = process.argv[2] || process.env.MODE || 'slips';
const TOKEN = process.env.TELEGRAM_BOT_TOKEN, CHAT = process.env.TELEGRAM_CHAT_ID, API = process.env.TELEGRAM_API_BASE || 'https://api.telegram.org';
const SITE = (process.env.SITE_URL || 'https://zurepick.com').replace(/\/$/, ''), TZ = 'Africa/Lagos';
if (!TOKEN || !CHAT) { console.log('Telegram: TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID not set, skipped'); process.exit(0); }
const day = (o = 0) => (o === 0 && process.env.POST_DAY) || new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(Date.now() + o * 864e5);
const load = (d) => { try { return JSON.parse(fs.readFileSync(`data/${d}.json`, 'utf8')).matches || []; } catch { return []; } };
const h = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const KEYS = ['o', 'dc', 'ou', 'o15', 'o35', 'bt'];
const rec = (ms) => ms.filter(settled).flatMap((m) => KEYS.map((k) => [k, pick(m, k)]).filter(([k, p]) => p && p.od && p.c >= MIN[k]).map(([k, p]) => ({ m, k, p, w: !!won(m, k, p) })));
const date = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' }).format(Date.now());
const foot = '\n\n18+ · Picks are chances, not guarantees. Play responsibly.';
// ---- never post the same thing twice ----
// Each post has a key (e.g. slip:2026-12-21:2). A key is claimed BEFORE sending, so two runs at the same moment cannot both post it.
// The record is a small file (TG_STATE_FILE, default data/tg-sent.json). It must be saved between runs: see the README note.
const STATE_FILE = process.env.TG_STATE_FILE || 'data/tg-sent.json';
const readSent = () => { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { return {}; } };
const writeSent = (o) => { try { fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(o)); } catch (e) { console.log('Could not save', STATE_FILE, e.message); } };
const claim = (key) => { const o = readSent(); if (o[key]) return false; const cut = Date.now() - 14 * 864e5; for (const k of Object.keys(o)) if (o[k] < cut) delete o[k]; o[key] = Date.now(); writeSent(o); return true; };
const release = (key) => { if (!key) return; const o = readSent(); delete o[key]; writeSent(o); };
let CUR = null;
async function send(text, key) {
  if (key) { if (!claim(key)) { console.log('Telegram: already sent, skipping', key); return; } CUR = key; }
  const r = await fetch(`${API}/bot${TOKEN}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: CHAT, text, parse_mode: 'HTML', disable_web_page_preview: true }), signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) { console.log('Telegram error', r.status, j.description || ''); release(key || CUR); process.exit(1); }
  console.log('Telegram: sent', MODE);
  console.log('Social:', JSON.stringify(await broadcast({ text: stripHtml(text) })));
}
// Sends a card picture with a caption. If the picture cannot be made or sent, the same words go out as a plain message instead.
async function sendCard(make, caption, fallback, key) {
  if (key) { if (!claim(key)) { console.log('Telegram: already sent, skipping', key); return; } CUR = key; }
  try {
    const png = make();
    const fd = new FormData();
    fd.append('chat_id', CHAT); fd.append('caption', caption); fd.append('parse_mode', 'HTML');
    fd.append('photo', new Blob([png], { type: 'image/png' }), 'zurepick-card.png');
    const r = await fetch(`${API}/bot${TOKEN}/sendPhoto`, { method: 'POST', body: fd });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw new Error(`Telegram ${r.status} ${j.description || ''}`);
    console.log('Telegram: sent card', MODE);
    console.log('Social:', JSON.stringify(await broadcast({ png, text: stripHtml(caption) })));
  } catch (e) { console.log('Card not sent, sending text instead:', e.message); await send(fallback || caption); }
}
const day0 = () => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(day() + 'T12:00:00Z'));
const legOf = (m, k, i, od, extra = {}) => ({ h: m.h, a: m.a, lg: m.lg, cn: m.cn, d: m.d, k, pick: MK[k].n[i], od, ...extra });
const logCards = (date) => {
  let L = { legs: [] }; try { L = JSON.parse(fs.readFileSync('data/slip-log.json', 'utf8')); } catch {}
  const ms = load(date), out = [];
  for (const t of [2, 3]) {
    const seen = new Set(), legs = [];
    for (const x of L.legs) { if (x.date !== date || x.target !== t || seen.has(x.key)) continue; const m = ms.find((y) => y.id === x.id); if (!m) continue; seen.add(x.key); legs.push({ m, x }); }
    if (!legs.length) continue;
    legs.sort((a, b) => Date.parse(a.m.d) - Date.parse(b.m.d));
    const cl = legs.map(({ m, x }) => legOf(m, x.k, x.i, x.od, { mark: settled(m) ? (won(m, x.k, { i: x.i }) ? 'won' : 'lost') : 'open', score: settled(m) ? `${m.sc[0]}-${m.sc[1]}` : '' }));
    const lost = cl.some((l) => l.mark === 'lost'), allWon = cl.every((l) => l.mark === 'won');
    out.push({ target: t, legs: cl, lost, allWon, total: legs.reduce((p, { x }) => p * x.od, 1), chance: Math.round(legs.reduce((p, { x }) => p * (x.c / 100), 1) * 100) });
  }
  return out;
};
// Graded slip legs from data/slip-log.json (written by log-slips.mjs). A leg counts once per slip size.
const slipRec = (days) => {
  let L = { legs: [] }; try { L = JSON.parse(fs.readFileSync('data/slip-log.json', 'utf8')); } catch {}
  const seen = new Set(), out = [];
  for (const x of L.legs) {
    if (!days.includes(x.date) || seen.has(x.key)) continue;
    const m = load(x.date).find((y) => y.id === x.id);
    if (!m || !settled(m)) continue;
    seen.add(x.key); out.push({ target: x.target, w: !!won(m, x.k, { i: x.i }) });
  }
  return out;
};
const slipLines = (R) => [2, 3, 5].map((t) => [t, sum(R.filter((x) => x.target == t))]).filter(([, x]) => x.n).map(([t, x]) => `• ${t} odds slip legs: ${x.w}/${x.n} (${x.r}%)`).join('\n');
const sum = (R) => ({ n: R.length, w: R.filter((x) => x.w).length, r: R.length ? Math.round((R.filter((x) => x.w).length / R.length) * 100) : 0 });

if (MODE == 'slips') {
  const cs = slipList(load(day()), Date.now()).filter((c) => c.legs.length && [2, 3].includes(c.target));
  if (!cs.length) { console.log('Telegram: no slips to post yet'); process.exit(0); }
  const block = (c) => `<b>${c.target} odds slip · total ${c.od.toFixed(2)}</b> (${c.chance}% combined chance)\n` + c.legs.map((x) => `• ${hm(x.m.d)} ${h(x.m.h)} v ${h(x.m.a)}: ${h(MK[x.k].n[x.i])} @${x.od.toFixed(2)}`).join('\n');
  let sentAny = false;
  for (const c of cs) {
    const card = () => renderZpCard({ title: `${c.target} odds slip`, date: day0() + ' · WAT', chips: [`${c.legs.length} games`, `chance ${c.chance}%`], legs: c.legs.map((x) => legOf(x.m, x.k, x.i, x.od)), total: c.od, chance: c.chance });
    await sendCard(card, `⚽ <b>ZurePick · ${c.target} odds slip</b>\n${h(date)}\nTotal ${c.od.toFixed(2)} · ${c.chance}% combined chance\n\nAll tips and match previews: ${SITE}/${foot}`, undefined, `slip:${day()}:${c.target}`); sentAny = true;
  }
  if (false) await send(`⚽ <b>ZurePick · today’s slips</b>\n${h(date)}\n\n${cs.map(block).join('\n\n')}\n\nTimes are WAT.\nAll tips and match previews: ${SITE}/${foot}`);
} else if (MODE == 'potd') {
  if (process.env.ENABLE_POTD !== '1') { console.log('Telegram: pick of the day is posted by GoalDossier; set ENABLE_POTD=1 to post it from here too'); process.exit(0); }
  let st = null; try { st = JSON.parse(fs.readFileSync('data/potd.json', 'utf8')); } catch {}
  if (!st || st.date !== day()) { console.log('Telegram: no pick of the day chosen yet'); process.exit(0); }
  const m = load(day()).find((x) => x.id === st.id);
  if (!m || Date.parse(m.d) < Date.now()) { console.log('Telegram: the pick of the day has already kicked off, not posting'); process.exit(0); }
  let file = ''; try { file = JSON.parse(fs.readFileSync('data/previews.json', 'utf8'))[st.id] || ''; } catch {}
  await sendCard(() => renderZpCard({ title: 'Pick of the day', date: day0() + ' · WAT', chips: [`${st.c}% chance`], legs: [legOf(m, 'o', st.i, st.od)], total: st.od, chance: st.c, totalLabel: 'ODDS' }), `★ <b>ZurePick · pick of the day</b>\n${h(m.h)} vs ${h(m.a)}\n${h(MK.o.n[st.i])} · odds ${Number(st.od).toFixed(2)}\nKick-off ${hm(m.d)} WAT\n\nFull preview: ${SITE}/${file}${foot}`, undefined, `potd:${day()}`);
  if (false) await send(`★ <b>ZurePick · pick of the day</b>\n${h(date)}\n\n<b>${h(m.h)} vs ${h(m.a)}</b>\n${h(MK.o.n[st.i])} · ${st.c}% chance · odds ${Number(st.od).toFixed(2)}\nKick-off ${hm(m.d)} WAT\n\nFull preview: ${SITE}/${file}${foot}`);
} else if (MODE == 'recap') {
  const R = rec(load(day())), S = sum(R);
  if (!S.n) { console.log('Telegram: nothing settled yet'); process.exit(0); }
  const byK = KEYS.map((k) => [k, sum(R.filter((x) => x.k == k))]).filter(([, x]) => x.n).map(([k, x]) => `• ${h(MK[k].l)}: ${x.w}/${x.n}`).join('\n');
  let pot = ''; try { if (process.env.ENABLE_POTD !== '1') throw 0; const st = JSON.parse(fs.readFileSync('data/potd.json', 'utf8')), m = st.date === day() && load(day()).find((x) => x.id === st.id); if (m && settled(m)) pot = `\n★ Pick of the day: ${h(m.h)} ${m.sc[0]}–${m.sc[1]} ${h(m.a)} (${h(MK.o.n[st.i])}) ${won(m, 'o', { i: st.i }) ? '✅ won' : '❌ lost'}\n`; } catch {}
  const sl = slipLines(slipRec([day()]));
  const cardsR = logCards(day());
  let potCard = null; try { if (process.env.ENABLE_POTD !== '1') throw 0; const st = JSON.parse(fs.readFileSync('data/potd.json', 'utf8')), m = st.date === day() && load(day()).find((x) => x.id === st.id); if (m && settled(m)) { const w = !!won(m, 'o', { i: st.i }); potCard = { m, st, w }; } } catch {}
  if (cardsR.length || potCard) {
    const head = `📊 <b>ZurePick · today’s results</b>\n${h(date)}\n${S.w} of ${S.n} published picks won (${S.r}%)\n\nEvery pick, win or lose: ${SITE}/weekly-review.html${foot}`;
    let first = true;
    if (potCard) { const { m, st, w } = potCard; await sendCard(() => renderZpCard({ title: 'Pick of the day', date: day0() + ' · result', chips: [w ? 'it won' : 'it lost'], legs: [legOf(m, 'o', st.i, st.od, { mark: w ? 'won' : 'lost', score: `${m.sc[0]}-${m.sc[1]}` })], total: st.od, chance: st.c, totalLabel: 'ODDS', seal: w ? { text: 'WON', color: '#2fd48b' } : { text: 'LOST', color: '#ff5a50' } }), first ? head : '', head, `res:${day()}:potd`); first = false; }
    for (const c of cardsR) { await sendCard(() => renderZpCard({ title: `${c.target} odds slip`, date: day0() + ' · result', chips: [`${c.legs.length} games`, c.lost ? 'the slip lost' : c.allWon ? 'the slip won' : 'waiting for games'], legs: c.legs, total: c.total, chance: c.chance, seal: c.lost ? { text: 'LOST', color: '#ff5a50' } : c.allWon ? { text: 'WON', color: '#2fd48b' } : null }), first ? head : '', head, `res:${day()}:${c.target}:${c.lost ? 'L' : c.allWon ? 'W' : 'P'}`); first = false; }
    process.exit(0);
  }
  await send(`📊 <b>ZurePick · today’s results</b>\n${h(date)}\n\n${S.w} of ${S.n} published picks won (${S.r}%)\n\n${byK}\n${pot}${sl ? `\n${sl}\n` : ''}\nEvery pick, win or lose: ${SITE}/weekly-review.html${foot}`, `recap:${day()}:${S.n}`);
} else if (MODE == 'weekly') {
  const R = [1, 2, 3, 4, 5, 6, 7].flatMap((o) => rec(load(day(-o)))), S = sum(R);
  if (!S.n) { console.log('Telegram: no weekly data yet'); process.exit(0); }
  const sl = slipLines(slipRec([1, 2, 3, 4, 5, 6, 7].map((o) => day(-o))));
  await send(`🗓 <b>ZurePick · weekly review</b>\n\nLast 7 days: ${S.w} of ${S.n} published picks won (${S.r}%).\n${sl ? `${sl}\n` : ''}The misses, the best calls and each market’s record: ${SITE}/weekly-review.html${foot}`, `weekly:${day()}`);
} else { console.log('Telegram: unknown mode', MODE); process.exit(1); }
