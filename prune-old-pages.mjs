// Match pages are no longer deleted: they are in the sitemap and earn search traffic.
// This step (same file name, so the workflow needs no edit) restores the ones deleted earlier, one time only.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const MARK = 'data/restored-match-pages.json';
if (!fs.existsSync(MARK)) {
  const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (git('rev-parse', '--is-shallow-repository').trim() === 'true') git('fetch', '--unshallow', '--quiet');
  const log = git('log', '--since=2026-11-27', '--diff-filter=D', '--no-renames', '--name-only', '--format=@%H', '--', 'prediction-*.html');
  const seen = new Set(), restored = [];
  let commit = '';
  for (const line of log.split('\n')) {
    if (line.startsWith('@')) { commit = line.slice(1); continue; }
    if (!line || seen.has(line)) continue;
    seen.add(line);
    if (fs.existsSync(line)) continue;
    const page = git('show', `${commit}^:${line}`);
    if (/<meta\s+name="robots"[^>]*noindex/i.test(page)) continue; // was never meant for Google
    fs.writeFileSync(line, page);
    restored.push(line);
  }
  fs.writeFileSync(MARK, JSON.stringify(restored));
  console.log(`restored ${restored.length} match pages`);
}
