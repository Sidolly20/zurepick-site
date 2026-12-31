// Locked daily slips (data/daily-slips.json). Loads in Node and in the visitor's browser.
const NODE = globalThis.process;
const fs = NODE?.getBuiltinModule?.('node:fs') || null;
export const LOCK_FILE = () => `${NODE?.env?.DATA_DIR || 'data'}/daily-slips.json`;
let cache = null;
export const setLocks = (j) => { cache = j && j.days ? j : null; };
export function locks() {
  if (!cache && fs) { try { setLocks(JSON.parse(fs.readFileSync(LOCK_FILE(), 'utf8'))); } catch {} }
  return cache || { days: {} };
}
