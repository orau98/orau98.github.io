import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNormalizedEntries } from '../src/utils/insectImageResolver.js';
import { partitionInsectsByPhoto, resolvePlantInsectPhotoBase } from '../src/utils/plantInsectPhotos.js';

const buildIndex = (names) => {
  const imageNames = new Set(names);
  return { imageNames, imageExtensions: {}, normalizedEntries: buildNormalizedEntries(imageNames, {}) };
};

test('関連昆虫を写真のある種とない種に、元の並びのまま分ける', () => {
  const index = buildIndex(['オオミズアオ', 'Papilio_xuthus']);
  const moth = { id: 'species-1', name: ' オオミズアオ ' };
  const legacy = { id: 'species-2', japaneseName: 'アゲハ', scientificName: 'Papilio xuthus Linnaeus, 1767' };
  const unknown = { id: 'species-3', name: '写真のない蛾', scientificName: 'Nothing here' };
  assert.deepEqual(partitionInsectsByPhoto([unknown, moth, legacy], index), { withPhoto: [moth, legacy], withoutPhoto: [unknown] });
  assert.deepEqual(partitionInsectsByPhoto(undefined, index), { withPhoto: [], withoutPhoto: [] });
});

test('写真のファイル名は索引にあるものだけを返し、なければ空文字にする', () => {
  const index = buildIndex(['Papilio_xuthus']);
  assert.equal(resolvePlantInsectPhotoBase({ name: 'アゲハ', scientificName: 'Papilio xuthus' }, index), 'Papilio_xuthus');
  assert.equal(resolvePlantInsectPhotoBase({ name: 'オオミズアオ', scientificName: 'Actias aliena' }, index), '');
  assert.equal(resolvePlantInsectPhotoBase({ name: 'オオミズアオ' }, buildIndex([])), '');
});
