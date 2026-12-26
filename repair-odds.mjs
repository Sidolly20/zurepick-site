// One-off repair: puts back the odds each finished game had BEFORE kick-off, using the Git history.
// "node repair-odds.mjs" only reports. "node repair-odds.mjs --apply" writes the changes.
// Needs the full history (in GitHub Actions: fetch-depth: 0).
import fs from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';
import { atomicJsonText, readJson } from './storage.mjs';

const APPLY = process.argv.includes('--apply'), KEYS = ['o', 'ou', 'o15', 'o35', 'bt'];
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 29 });
if (git('rev-parse', '--is-shallow-repository').trim() === 'true') throw new Error('Shallow clone: the full Git history is needed.');

// Games whose stored odds were fetched after kick-off.
const late = (m) => m.oa && m.oa >= Date.parse(m.d);
const files = fs.readdirSync('data').filter((f) => /^\d{4}-\d\d-\d\d\.json$/.test(f)).map((f) => ['data/' + f, readJson('data/' + f)]);
// Keyed by day file + game, because a rescheduled game can appear in two files with different kick-off times.
const key = (file, m) => file + '|' + m.id;
const wanted = new Map(files.flatMap(([file, j]) => j.matches.filter(late).map((m) => [key(file, m), Date.parse(m.d)])));
const ids = new Set(files.flatMap(([, j]) => j.matches.filter(late).map((m) => m.id)));

// Walk every saved version of the day files, oldest first; keep the last odds fetched before kick-off.
const blobs = git('log', '--reverse', '--raw', '--no-abbrev', '--format=', '--', 'data/2*.json').split('\n')
  .map((l) => l.split(/\s+/)).filter((p) => /^data\/\d{4}-\d\d-\d\d\.json$/.test(p[5] || '') && !/^0+$/.test(p[3])).map((p) => p[3]);
const before = new Map();
function read(sha_json) {
  let j; try { j = JSON.parse(sha_json); } catch { return; }
  for (const m of j.matches || []) {
    const k2 = key('data/' + j.date + '.json', m), ko = wanted.get(k2); if (!ko) continue;
    const at = m.oa || Date.parse(j.updated);
    if (at < ko && KEYS.some((k) => m[k])) before.set(k2, { at, odds: Object.fromEntries(KEYS.filter((k) => m[k]).map((k) => [k, m[k]])) });
  }
}
await new Promise((done, fail) => {
  const cat = spawn('git', ['cat-file', '--batch']);
  let buf = [], len = 0, need = null;
  cat.stdout.on('data', (d) => {
    buf.push(d); len += d.length;
    if (need !== null && len < need) return;
    let b = Buffer.concat(buf);
    for (;;) {
      if (need === null) { const nl = b.indexOf(10); if (nl < 0) break; need = +b.subarray(0, nl).toString().split(' ')[2] + 1; b = b.subarray(nl + 1); }
      if (b.length < need) break;
      read(b.subarray(0, need - 1).toString()); b = b.subarray(need); need = null;
    }
    buf = [b]; len = b.length;
  });
  cat.on('error', fail); cat.on('close', (c) => (c ? fail(new Error('git cat-file failed')) : done()));
  cat.stdin.end(blobs.join('\n') + '\n');
});

const restored = new Set(), cleared = new Set();
for (const [file, j] of files) {
  let touched = false;
  for (const m of j.matches) {
    if (!late(m)) continue;
    const old = before.get(key(file, m));
    for (const k of KEYS) delete m[k];
    if (old) { Object.assign(m, old.odds); m.oa = old.at; restored.add(m.id); } else { delete m.oa; cleared.add(m.id); }
    touched = true;
  }
  if (touched && APPLY) atomicJsonText(file, JSON.stringify(j));
}
// Drop the graded picks for those games; the next site build grades them again from the repaired odds.
const H = readJson('data/history.json', {});
let regraded = 0; for (const id of ids) if (H[id]) { delete H[id]; regraded++; }
if (APPLY) atomicJsonText('data/history.json', JSON.stringify(H));
console.log(`${APPLY ? 'REPAIRED' : 'PREVIEW ONLY, nothing changed'}: ${ids.size} games had odds fetched after kick-off. ${restored.size} get their pre-match odds back, ${cleared.size} had none saved before kick-off so their odds are removed, ${regraded} records to re-grade.`);
