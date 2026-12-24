import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assertSingleSitemapLoc, collectionProfilePath, collectionSitemapChecks,
} from '../scripts/lib/collectionSmoke.mjs';

test('collection gate checks clean locale-specific URLs in all four indexed sitemaps', () => {
  const checks = collectionSitemapChecks();
  assert.deepEqual(checks.map(({ file }) => file), [
    '/sitemap-beetle.xml', '/sitemap-plant.xml', '/sitemap-en-beetle.xml', '/sitemap-en-plant.xml',
  ]);
  assert.ok(checks.every(({ urls }) => urls.length === 3));
  assert.equal(new Set(checks.flatMap(({ urls }) => urls)).size, 12);
  assert.ok(checks.every(({ urls }) => urls.every((url) => !url.includes('/meta/'))));
  const englishPlants = checks.find(({ file }) => file === '/sitemap-en-plant.xml').urls.map(decodeURI);
  assert.ok(englishPlants.some((url) => url.endsWith('/en/plant/クワノハエノキ/')));
  assert.ok(englishPlants.every((url) => !url.includes('リュウキュウエノキ')));
  assert.equal(decodeURI(collectionProfilePath('ja', 'plant', 'リュウキュウエノキ')), '/plant/リュウキュウエノキ/');
});

test('collection gate excludes URLs that are aliases, prefix matches or duplicate sitemap locs', () => {
  const canonical = 'https://orau98.github.io/en/plant/AA/';
  const stem = '<loc>' + canonical;
  assert.doesNotThrow(() => assertSingleSitemapLoc(stem + '</loc>', canonical));
  assert.throws(() => assertSingleSitemapLoc(stem + 'alias</loc>', canonical), /exactly once/);
  assert.throws(() => assertSingleSitemapLoc(stem + '</loc>' + stem + '</loc>', canonical), /exactly once/);
});
