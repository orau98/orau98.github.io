import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildRecordPlantPath } from '../src/utils/recordPlantRoute.js';
import { buildPlantPath } from '../src/utils/siteTaxonomy.js';
test('only two existing English record links target their current canonical SPA pages; raw labels and generic routes untouched',()=>{
  const {aliasToCanonical}=JSON.parse(fs.readFileSync(new URL('../normalized_data/ylist-lite.json',import.meta.url),'utf8'));
  const maps={'コウゾ':'ヒメコウゾ','シラカバ':'シラカンバ'};
  for(const [alias,name] of Object.entries(maps)){
    assert.equal(aliasToCanonical[alias],name);
    assert.equal(buildRecordPlantPath(alias,'en'),buildPlantPath(name,'en'));
    assert.equal(buildRecordPlantPath(alias,'ja'),buildPlantPath(alias,'ja'));
    assert.equal(buildRecordPlantPath(name,'en'),buildPlantPath(name,'en'));
    assert.notEqual(buildRecordPlantPath(alias,'en'),buildPlantPath(alias,'en'));
  }
  for(const alias of Object.keys(aliasToCanonical).filter(n=>!Object.hasOwn(maps,n))){
    for(const loc of ['ja','en'])assert.equal(buildRecordPlantPath(alias,loc),buildPlantPath(alias,loc));
  }
  for(const n of ['ウリ科の栽培種','コウゾ（クワ科）','シラカバ（カバノキ科）','シナノキ',undefined])for(const loc of ['ja','en'])assert.equal(buildRecordPlantPath(n,loc),buildPlantPath(n,loc));
});
