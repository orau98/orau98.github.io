import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNormalizedEntries } from '../src/utils/insectImageResolver.js';
import { buildInsectImageUrls, buildPlantImageUrls, buildPlantScientificBaseMap, createNetworkImageStore } from '../src/utils/networkImages.js';

const imageNames = new Set(['Papilio_xuthus']);
const imageExtensions = { Papilio_xuthus: '.JPG' };
const imageIndex = { imageNames, imageExtensions, normalizedEntries: buildNormalizedEntries(imageNames, imageExtensions) };

const plantUrls = (filename) => {
  const encoded = encodeURIComponent(filename);
  return [`/images/resized/plants/${encoded}.1024.jpg`, `/images/resized/plants/${encoded}.640.jpg`, `/images/plants/${encoded}.jpg`];
};

test('写真のURLを持つ昆虫は、その縮小版を先に、元の写真を最後に試す', () => {
  assert.deepEqual(buildInsectImageUrls({ name: 'アゲハ', image: '/images/insects/Papilio%20xuthus.jpg?v=1' }, imageIndex), [
    '/images/resized/insects/Papilio%20xuthus.640.webp',
    '/images/resized/insects/Papilio%20xuthus.320.webp',
    '/images/insects/Papilio%20xuthus.jpg?v=1',
  ]);
  assert.deepEqual(buildInsectImageUrls({ name: 'アゲハ', image: '/elsewhere/photo.png' }, imageIndex), ['/elsewhere/photo.png']);
});

test('写真のURLが無い昆虫は学名で画像索引を引き、小さい縮小版から順に試す', () => {
  assert.deepEqual(buildInsectImageUrls({ name: 'アゲハ', scientificName: 'Papilio xuthus' }, imageIndex), [
    '/images/resized/insects/Papilio_xuthus.320.webp',
    '/images/resized/insects/Papilio_xuthus.640.webp',
    '/images/resized/insects/Papilio_xuthus.1024.webp',
    '/images/insects/Papilio_xuthus.JPG',
  ]);
  assert.deepEqual(buildInsectImageUrls({ name: '写真のない種', scientificName: 'Aus bus' }, imageIndex), []);
});

test('植物の写真は、名前が一致する先頭の2枚までを候補にする', () => {
  const plantScientificBaseMap = buildPlantScientificBaseMap({});
  const urlsOf = (plantName, plantImageNames) => buildPlantImageUrls(plantName, { plantImageNames, plantScientificBaseMap });
  assert.deepEqual(urlsOf('クヌギ（ブナ科）', ['コナラ', 'クヌギ', 'クヌギ_2', 'クヌギ_3']), [...plantUrls('クヌギ'), ...plantUrls('クヌギ_2')]);
  assert.deepEqual(urlsOf('カシワ', ['コナラ', 'クヌギ']), []);
  assert.deepEqual(urlsOf('クヌギ', []), []);
});

test('学名のファイル名しか無い植物の写真は、和名と別名のどちらからも見つかる', () => {
  const plantScientificBaseMap = buildPlantScientificBaseMap({ クヌギ: { scientificName: 'Quercus acutissima', aliases: ['ツルバミ'] } });
  for (const name of ['クヌギ', 'ツルバミ', 'ツルバミの葉']) {
    assert.deepEqual(buildPlantImageUrls(name, { plantImageNames: ['Quercus_acutissima'], plantScientificBaseMap }), plantUrls('Quercus_acutissima'), name);
  }
});

test('写真の候補は1枚ずつ読み込み、失敗したときだけ次の候補に進む', (t) => {
  const images = [];
  globalThis.Image = class { constructor() { images.push(this); } };
  t.after(() => { delete globalThis.Image; });
  let loadCount = 0;
  const store = createNetworkImageStore(() => { loadCount += 1; });
  const candidates = ['/a.webp', '/b.webp', '/c.webp'];
  const requestedUrls = () => images.map((image) => image.src);

  assert.equal(store.request(candidates), null);
  assert.equal(store.request(candidates), null);
  assert.deepEqual(requestedUrls(), ['/a.webp']);

  images[0].onerror();
  assert.equal(store.request(candidates), null);
  assert.deepEqual(requestedUrls(), ['/a.webp', '/b.webp']);
  assert.equal(loadCount, 0);

  images[1].onload();
  assert.equal(loadCount, 1);
  assert.equal(store.request(candidates), images[1]);
  assert.equal(store.findLoaded(candidates), images[1]);
  assert.deepEqual(requestedUrls(), ['/a.webp', '/b.webp']);
});
