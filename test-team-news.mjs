import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRss, aboutTeam } from './collect-news.mjs';
import { renderMatchNews, renderTeamNews, kindOf, _setStoreForTest } from './team-news.mjs';
import { teamKey } from './teams.mjs';

const now = Date.now();
const rss = (title, ago = 5) => `<rss><channel><item><title>${title}</title><link>https://news.example/a</link><pubDate>${new Date(now - ago * 36e5).toUTCString()}</pubDate><source url="x">Paper</source></item></channel></rss>`;

test('keeps on-topic fresh headlines and strips the publisher suffix', () => {
  const r = parseRss(rss('Everton defender returns to training - Paper'), 'Everton FC', now);
  assert.equal(r.length, 1); assert.equal(r[0].title, 'Everton defender returns to training');
});
test('drops off-topic and stale headlines', () => {
  assert.equal(parseRss(rss('Chelsea sign a striker - Paper'), 'Everton FC', now).length, 0);
  assert.equal(parseRss(rss('Everton story - Paper', 24 * 30), 'Everton FC', now).length, 0);
  assert.ok(aboutTeam('Man Utd v Brighton', 'Brighton and Hove Albion') === true);
});
test('classifies availability headlines', () => {
  assert.equal(kindOf('Striker ruled out with hamstring injury').id, 'fitness');
  assert.equal(kindOf('Captain banned after red card').id, 'ban');
  assert.equal(kindOf('Club announce new kit').id, 'news');
});
test('renders nothing without headlines and links out safely with them', () => {
  _setStoreForTest({ teams: {} });
  assert.equal(renderMatchNews({ h: 'Everton', a: 'Fulham' }), '');
  assert.equal(renderTeamNews({ team: 'Everton' }), '');
  _setStoreForTest({ teams: { [teamKey('Everton')]: { items: [{ title: 'Everton injury update', source: 'Paper', url: 'https://news.example/a', ts: now - 36e5 }] } } });
  const html = renderMatchNews({ h: 'Everton', a: 'Fulham', now });
  assert.match(html, /rel="nofollow noopener noreferrer"/);
  assert.match(html, /No fresh headlines/);
});
