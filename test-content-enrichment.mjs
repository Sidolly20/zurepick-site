import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = process.cwd();
const read = (file) => fs.readFileSync(`${root}/${file}`, 'utf8');
const words = (html) => (html.replace(/<script\b[\s\S]*?<\/script>/gi, ' ').replace(/<style\b[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&(?:nbsp|amp|quot|#39);/g, ' ').match(/[a-z0-9]+(?:['’-][a-z0-9]+)*/gi) || []).length;
const register = JSON.parse(read('data/indexable-match-pages.json'));

test('every approved historical match report is rebuilt with its own recent-form comparison', () => {
  assert.equal(register.pages.length, 25);
  for (const item of register.pages) {
    const html = read(item.file);
    assert.match(html, /<meta name="robots" content="index,follow/i, `${item.file} must remain indexable`);
    assert.match(html, new RegExp(`<link rel="canonical" href="https://zurepick\\.com/${item.file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`));
    assert.match(html, /id="form-comparison"/, `${item.file} must show the data-backed pre-match form comparison`);
    assert.match(html, /Points per game/);
    assert.match(html, /Sample sizes:/);
    assert.ok(words(html) >= 900, `${item.file} must retain substantive visible content`);
  }
});

test('league pages with sufficient recorded results expose recent form and recent scorelines', () => {
  const files = fs.readdirSync(root).filter((f) => /^[a-z0-9-]+-predictions\.html$/.test(f));
  const enriched = files.filter((f) => read(f).includes('Latest results in our'));
  assert.ok(enriched.length >= 5, `expected several league pages with sufficient results, found ${enriched.length}`);
  for (const file of enriched) {
    const html = read(file);
    assert.match(html, /Recent league form: last tracked games/);
    assert.match(html, /Latest results in our/);
    assert.match(html, /Points\/game/);
    assert.match(html, /not a claim of a complete official league database/);
  }
});

test('data-supported league tables explain scoring rate, defensive rate and table spread', () => {
  const files = fs.readdirSync(root).filter((f) => /^[a-z0-9-]+-predictions\.html$/.test(f));
  const enriched = files.filter((f) => read(f).includes('What the current'));
  assert.ok(enriched.length >= 5, `expected several league pages with verified table rows, found ${enriched.length}`);
  for (const file of enriched) {
    const html = read(file);
    assert.match(html, /strongest scoring rate/);
    assert.match(html, /lowest goals-conceded rate/);
    assert.match(html, /points from first to fifth|current table contains/);
  }
});

test('match pages are indexed only when approved or when they pass the evidence rules', () => {
  const approved = new Set(register.pages.map((x) => x.file));
  const evidence = new Set(JSON.parse(read('.seo-audit-output/evidence-indexation.json')).indexed);
  const files = fs.readdirSync(root).filter((f) => /^prediction-.+\.html$/.test(f));
  let indexed = 0, noindex = 0;
  for (const file of files) {
    const html = read(file);
    if (approved.has(file) || evidence.has(file)) { assert.match(html, /<meta name="robots" content="index,follow/i); indexed++; }
    else { assert.match(html, /<meta name="robots" content="noindex,\s*follow/i, `${file} must remain excluded`); noindex++; }
  }
  assert.ok(indexed >= 25 && indexed <= 425, `indexed ${indexed}`);
  assert.ok(noindex > indexed, 'indexation must stay selective');
});
test('team pages are indexed only when they carry results evidence', () => {
  const files = fs.readdirSync(root).filter((f) => /^team-.+\.html$/.test(f));
  const indexed = files.filter((f) => /<meta name="robots" content="index,follow/i.test(read(f)));
  assert.equal(files.length, 167);
  for (const f of indexed) assert.match(read(f), /results, game by game|<h2>Season record/i, `${f} is indexable without results evidence`);
  assert.ok(indexed.length >= 30);
});

test('all approved match reports are present in the sitemap', () => {
  const sitemap = read('sitemap.xml');
  for (const item of register.pages) assert.ok(sitemap.includes(`https://zurepick.com/${item.file}`), `${item.file} missing from sitemap`);
});
