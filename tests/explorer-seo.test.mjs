import assert from 'node:assert/strict';
import test from 'node:test';

import { buildExplorerListSeo } from '../src/utils/explorerSeo.js';

const counts = {
  moths: 6500,
  butterflies: 238,
  beetles: 220,
  longhornbeetles: 780,
  barkbeetles: 300,
  leafbeetles: 640,
  aphids: 700,
  hostPlants: 2952,
};
const seoOf = (explorerHubPath, locale) => buildExplorerListSeo({ explorerHubPath, counts, locale });
const ORIGIN = 'https://orau98.github.io';

test('canonical とパンくずは、言語ごとの末尾スラッシュ付きURLにする', () => {
  const urlsOf = (path, locale) => {
    const { canonical, breadcrumbItems } = seoOf(path, locale);
    return [canonical, ...breadcrumbItems.map(({ name, url }) => `${name} ${url}`)];
  };
  assert.deepEqual(urlsOf('/', 'ja'), [`${ORIGIN}/`, `昆虫植物図鑑 ${ORIGIN}/`]);
  assert.deepEqual(urlsOf('/moth', 'ja'), [
    `${ORIGIN}/moth/`,
    `昆虫植物図鑑 ${ORIGIN}/`,
    `昆虫 ${ORIGIN}/moth/`,
  ]);
  assert.deepEqual(urlsOf('/plant', 'en'), [
    `${ORIGIN}/en/plant/`,
    `Insects and Host Plants of Japan ${ORIGIN}/en/`,
    `Plants ${ORIGIN}/en/plant/`,
  ]);
  assert.equal(seoOf('/', 'en').canonical, `${ORIGIN}/en/`);
});

test('title は一覧の種類と言語で変える', () => {
  assert.deepEqual(
    ['/', '/moth', '/plant'].flatMap((path) => [seoOf(path, 'ja').title, seoOf(path, 'en').title]),
    [
      '昆虫植物図鑑｜日本産昆虫と食草を検索',
      'Insects and Host Plants of Japan',
      '昆虫一覧（蛾・蝶・甲虫・アブラムシ）| 昆虫植物図鑑',
      'Insect index | Insects and Host Plants of Japan',
      '植物一覧（食草・訪花）| 昆虫植物図鑑',
      'Plant index | Insects and Host Plants of Japan',
    ],
  );
});

test('説明文の種数は、蛾と蝶を合わせ、英語だけ3桁区切りにする', () => {
  assert.match(seoOf('/', 'ja').description, /^蛾・蝶 6738種、.*食草 2952種を掲載。/);
  assert.match(seoOf('/', 'en').description, /Includes 6,738 species of butterflies and moths, .* and 2,952 species of plants\.$/);
  assert.match(seoOf('/moth', 'ja').description, /蛾・蝶 6738種、タマムシ 220種、カミキリムシ 780種、キクイムシ 300種、ハムシ 640種、アブラムシ 700種/);
  assert.match(seoOf('/plant', 'ja').description, /食草・訪花植物 2952種/);
  assert.match(seoOf('/plant', 'en').description, /^Browse 2,952 species of host plants/);
});
