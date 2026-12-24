import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlantSearchText, getPlantSearchScientificName, orderPlantsByQuery } from '../src/utils/insectCardData.js';
import { planInitialDataLoad, isRouteDataReady } from '../src/utils/dataLitePlan.js';
import { createDataPartitionLoader } from '../src/services/dataPartitionLoader.js';
import { matchesSearchQuery, parseSearchQuery } from '../src/utils/searchQuery.js';

const profiles = {
  クスノキ: { scientificName: 'Cinnamomum camphora' },
  ヤブニッケイ: { scientificName: 'Cinnamomum tenuifolium' },
  クヌギ: { scientificName: 'Quercus acutissima' },
  コナラ: { scientificName: 'Quercus serrata' },
};
test('plant scientific-name search indexes only existing host or flower records and existing exact profiles', () => {
  const moth = { hostPlantsDetailed: [
    { name: 'クスノキ（クスノキ科）', lifeStage: '幼虫' },
    { name: 'ヤブニッケイ', lifeStage: '成虫', plantPart: '花' },
    { name: 'クヌギ', observationType: '採集植物' },
    { name: 'コナラ', plantPart: '枯れ葉' },
    { name: '未同定植物' },
  ] };
  const text = buildPlantSearchText(moth, profiles);
  assert.match(text, /クスノキ cinnamomum camphora/);
  assert.match(text, /ヤブニッケイ cinnamomum tenuifolium/);
  assert.doesNotMatch(text, /quercus|クヌギ|コナラ/);
  assert.equal(getPlantSearchScientificName('クヌギ属', profiles), '');
  assert.equal(getPlantSearchScientificName('不明', profiles), '');
  assert.equal(matchesSearchQuery(parseSearchQuery('Cinnamomum camphora'), [text]), true);
  assert.equal(matchesSearchQuery(parseSearchQuery('Quercus acutissima'), [text]), false);
  assert.match(buildPlantSearchText({ hostPlants: ['クヌギ'] }, profiles), /quercus acutissima/);
  assert.match(buildPlantSearchText(moth, {}), /クスノキ/);
});
test('a matching scientific binomial is shown before a partial congener even on Japanese cards', () => {
  const candidates = [
    { name: 'ヤブニッケイ', label: 'ヤブニッケイ', scientificName: 'Cinnamomum tenuifolium' },
    { name: 'コナラ', label: 'コナラ', scientificName: 'Quercus serrata' },
    { name: 'クスノキ', label: 'クスノキ', scientificName: 'Cinnamomum camphora' },
  ];
  assert.deepEqual(orderPlantsByQuery(candidates, parseSearchQuery('Cinnamomum camphora')).map(x => x.name),
    ['クスノキ','ヤブニッケイ','コナラ']);
  assert.deepEqual(orderPlantsByQuery(candidates, null), candidates);
});


test('Latin queries request the existing profile partition without loading all plant partitions or blocking the search input route', async () => {
  const calls = [];
  const state = [];
  const loader = createDataPartitionLoader({
    readJson: async (file) => {
      calls.push(file);
      return file === 'plant-details-lite.json' ? profiles : [];
    },
    onState: value => state.push(value),
  });
  await loader.ensurePlan(planInitialDataLoad({ pathname: '/', search: '?q=クスノキ' }));
  assert.ok(!calls.some(file => file.includes('plant-') || file === 'hostplants.json'));
  assert.equal(loader.getState().plantProfilesReady, false);
  assert.equal(isRouteDataReady(loader.getState(), '/', '?q=Cinnamomum+camphora'), true);
  await loader.ensurePlan(planInitialDataLoad({ pathname: '/', search: '?q=Cinnamomum+camphora' }));
  assert.equal(calls.filter(file => file === 'plant-details-lite.json').length, 1);
  assert.ok(!calls.some(file => ['hostplants.json','flower-visit-plants.json','dead-leaf-plants.json'].includes(file)));
  assert.equal(loader.getState().plantProfilesReady, true);
  assert.equal(loader.getState().plantsReady, false);
  await loader.ensurePlan(planInitialDataLoad({ pathname: '/', search: '?q=Quercus' }));
  assert.equal(calls.filter(file => file === 'plant-details-lite.json').length, 1);
  assert.ok(state.length > 0);
});
