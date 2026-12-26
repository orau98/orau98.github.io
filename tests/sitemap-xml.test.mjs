import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildRobotsTxt,
  compareDiscoverySeedUrls,
  dedupeUrls,
  newestLastmod,
  renderSitemapIndex,
  renderUrlList,
  renderUrlSet,
} from '../scripts/lib/sitemapXml.mjs';

const entry = (loc, overrides = {}) => ({
  loc, lastmod: '2026-10-01', changefreq: 'monthly', priority: '0.6', ...overrides,
});

test('URL の一覧を XML にし、XML の記号は文字参照にする', () => {
  assert.equal(renderUrlSet([entry(`https://example.test/D'A/?a=1&b="<>"`)], '2026-10-02'), [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!-- generated: 2026-10-02 -->',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    '  <url>',
    '    <loc>https://example.test/D&apos;A/?a=1&amp;b=&quot;&lt;&gt;&quot;</loc>',
    '    <lastmod>2026-10-01</lastmod>',
    '    <changefreq>monthly</changefreq>',
    '    <priority>0.6</priority>',
    '  </url>',
    '</urlset>',
  ].join('\n'));
});

test('インデックスには各ファイルの URL と更新日だけを載せる', () => {
  assert.equal(renderSitemapIndex([entry('https://example.test/a&b.xml')], '2026-10-02'), [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!-- generated: 2026-10-02 -->',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    '  <sitemap>',
    '    <loc>https://example.test/a&amp;b.xml</loc>',
    '    <lastmod>2026-10-01</lastmod>',
    '  </sitemap>',
    '</sitemapindex>',
  ].join('\n'));
});

test('テキスト版は1行に1つの URL を、文字参照にせず並べる', () => {
  assert.equal(renderUrlList([entry('https://example.test/?a=1&b=2'), entry('https://example.test/b/')]),
    'https://example.test/?a=1&b=2\nhttps://example.test/b/\n');
});

test('ファイルの更新日は、載せたページのうち最も新しい日付', () => {
  assert.equal(newestLastmod([
    entry('a', { lastmod: '2026-09-30' }), entry('b', { lastmod: '2026-10-02' }), entry('c'),
  ]), '2026-10-02');
});

test('同じ URL は先に入れたものを残し、URL の無い項目は捨てる', () => {
  const first = entry('a', { priority: '1.0' });
  const other = entry('b');
  assert.deepEqual(dedupeUrls([first, null, other, entry('a'), entry('')]), [first, other]);
});

test('補助シードは、データの豊富なページ、優先度の高い順、URL 順に並べる', () => {
  const sorted = [
    entry('monthly-high', { priority: '0.9' }),
    entry('weekly-b', { changefreq: 'weekly' }),
    entry('weekly-high', { changefreq: 'weekly', priority: '0.8' }),
    entry('weekly-a', { changefreq: 'weekly' }),
  ].sort(compareDiscoverySeedUrls);
  assert.deepEqual(sorted.map(({ loc }) => loc), ['weekly-high', 'weekly-a', 'weekly-b', 'monthly-high']);
});

// 同じ内容の入口を増やすと Search Console の統計が分かれるため、2つに固定する。
test('robots.txt が案内するサイトマップは、正規の入口と補助シードの2つだけ', () => {
  assert.equal(buildRobotsTxt('https://example.test'), [
    'User-agent: *',
    'Allow: /',
    '',
    'Sitemap: https://example.test/sitemap.xml',
    'Sitemap: https://example.test/search-console-discovery-seed.xml',
    '',
  ].join('\n'));
});
