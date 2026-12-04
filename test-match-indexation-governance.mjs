import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { assessMatchPage, applyApprovedMatchIndexation, loadApprovedMatchPages } from './match-indexation-governance.mjs';

const file = 'prediction-arsenal-vs-chelsea-2026-12-02.html';
const leaguePage = 'premier-league-predictions.html';
const words = Array.from({ length: 100 }, (_, i) => `football analysis evidence context ${i}`).join(' ');
const body = `<main><h1>Arsenal 2–1 Chelsea: match report</h1>${[
  'Match report: stored market signals and result', 'Reconstructed match context', 'What the market thinks', 'Recent form', 'Goals',
  'Our picks and their result', 'Scoreline evidence', 'Home and away comparison', 'Interpreting the prices', 'What happened in the match',
  'Limitations and methodology'
].map((x) => `<section><h2>${x}</h2><p>${words}</p></section>`).join('')}</main>`;
const jsonLd = ['WebPage', 'BreadcrumbList', 'FAQPage'].map((t) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': t })}</script>`).join('');
const matchHtml = (robots = 'noindex, follow') => `<!doctype html><html><head><title>Arsenal 2–1 Chelsea: Detailed Premier League Match Report (2 Dec)</title><meta name="description" content="A detailed review of Arsenal 2–1 Chelsea, with the final score, pre-match market signals, recent form and a transparent assessment of the published prediction."><link rel="canonical" href="https://zurepick.com/${file}"><meta name="robots" content="${robots}">${jsonLd}</head><body>${body}</body></html>`;
const leagueHtml = () => '<html><head><meta name="robots" content="index,follow"><link rel="canonical" href="https://zurepick.com/premier-league-predictions.html"></head><body>Premier League analysis</body></html>';
function fixture(fn) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'zp-match-index-'));
  try {
    fs.mkdirSync(path.join(root, 'data'), { recursive: true });
    fs.writeFileSync(path.join(root, file), matchHtml());
    fs.writeFileSync(path.join(root, leaguePage), leagueHtml());
    fs.writeFileSync(path.join(root, 'data/indexable-match-pages.json'), JSON.stringify({ version: 1, pages: [{ file, league: 'Premier League', leaguePage, date: '2026-12-02', title: 'Arsenal 2–1 Chelsea: Detailed Premier League Match Report (2 Dec)' }] }));
    fn(root);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

test('strictly approves a completed, informative, self-canonical report with required structured data', () => fixture((root) => {
  const a = assessMatchPage(fs.readFileSync(path.join(root, file), 'utf8'), file, { today: '2026-12-04', leaguePageHtml: leagueHtml() });
  assert.equal(a.eligible, true);
  assert.ok(a.visibleWords >= 900);
  assert.equal(a.headingCount, 11);
}));

test('does not approve upcoming fixtures', () => fixture((root) => {
  const upcoming = file.replace('2026-12-02', '2026-12-05');
  const a = assessMatchPage(matchHtml().replaceAll(file, upcoming), upcoming, { today: '2026-12-04', leaguePageHtml: leagueHtml() });
  assert.equal(a.eligible, false);
  assert.ok(a.reasons.includes('completedFixtureDate'));
}));

test('does not approve thin content or missing structured data', () => fixture((root) => {
  const thin = matchHtml().replace(body, '<main><h1>Arsenal 2–1 Chelsea: match report</h1><p>Short report.</p></main>').replace(jsonLd, '');
  const a = assessMatchPage(thin, file, { today: '2026-12-04', leaguePageHtml: leagueHtml() });
  assert.equal(a.eligible, false);
  assert.ok(a.reasons.includes('substantiveVisibleContent'));
  assert.ok(a.reasons.includes('requiredStructuredData'));
}));

test('requires an indexable competition landing page', () => fixture((root) => {
  const a = assessMatchPage(matchHtml(), file, { today: '2026-12-04', leaguePageHtml: '<meta name="robots" content="noindex,follow">' });
  assert.equal(a.eligible, false);
  assert.ok(a.reasons.includes('competitionLandingPageIndexable'));
}));

test('applies index only to approved pages and writes a report', () => fixture((root) => {
  const r = applyApprovedMatchIndexation(root, { today: '2026-12-04' });
  assert.equal(r.indexedCount, 1);
  assert.equal(r.withheldCount, 0);
  assert.match(fs.readFileSync(path.join(root, file), 'utf8'), /name="robots" content="index,follow/);
  assert.ok(fs.existsSync(path.join(root, '.seo-audit-output/match-indexation-pilot.json')));
}));

test('enforces a maximum 25-page register and rejects duplicates', () => fixture((root) => {
  const p = JSON.parse(fs.readFileSync(path.join(root, 'data/indexable-match-pages.json'), 'utf8'));
  p.pages.push(p.pages[0]);
  fs.writeFileSync(path.join(root, 'data/indexable-match-pages.json'), JSON.stringify(p));
  assert.throws(() => loadApprovedMatchPages(root), /duplicate/);
}));
