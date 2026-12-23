import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldFetchLegacyHostPlants } from '../src/utils/legacyHostFallback.js';

test('explicit complete detail with both host arrays empty does not download legacy CSV', () => {
  assert.equal(shouldFetchLegacyHostPlants({_detail:true,hostPlants:[],hostPlantsDetailed:[]}), false);
  assert.equal(shouldFetchLegacyHostPlants(null), false);
});

test('legacy or incomplete records retain the existing fallback', () => {
  for (const record of [
    {_detail:false,hostPlants:[]},
    {_detail:false,hostPlants:[],hostPlantsDetailed:[]},
    {hostPlants:[],hostPlantsDetailed:[]},
    {_detail:true,hostPlants:[]},
    {_detail:true,hostPlantsDetailed:[]},
    {_detail:true,hostPlants:null,hostPlantsDetailed:[]},
    {},
  ]) assert.equal(shouldFetchLegacyHostPlants(record), true);
});

test('known host data suppresses legacy fetch and does not discriminate record role', () => {
  for (const record of [
    {_detail:false,hostPlants:['plant']},
    {_detail:true,hostPlants:[],hostPlantsDetailed:[{name:'plant',isFlowerVisit:true}]},
    {hostPlantsDetailed:[{name:'plant',observationType:'産卵植物'}]},
  ]) assert.equal(shouldFetchLegacyHostPlants(record), false);
});

test('catalog placeholder to complete detail transition stops only the now-unnecessary request', () => {
  const catalog={_detail:false,hostPlants:[]};
  const full={_detail:true,hostPlants:[],hostPlantsDetailed:[]};
  assert.equal(shouldFetchLegacyHostPlants(catalog), true);
  assert.equal(shouldFetchLegacyHostPlants(full), false);
  assert.equal(shouldFetchLegacyHostPlants({...full,hostPlantsDetailed:[{name:'plant'}]}), false);
  assert.equal(shouldFetchLegacyHostPlants({hostPlants:[]}), true);
});
