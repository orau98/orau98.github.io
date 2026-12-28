import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import Papa from 'papaparse';
import { buildInsectRecords } from '../scripts/lib/meta/ja/insectRecords.mjs';
import { normalizeHostRecord } from '../src/utils/hostRecord.js';
import { namedSubstrateMetaRecordsForPlant, makeNamedSubstrateMetaInsectIndex, renderNamedSubstrateMetaSection } from '../scripts/lib/namedSubstrateMeta.mjs';
import { describePlantRelations } from '../scripts/lib/meta/ja/plantRelations.mjs';
import { buildPlantDescriptions } from '../scripts/lib/meta/ja/plantText.mjs';
import { buildPlantCitationEntries } from '../scripts/lib/meta/ja/citations.mjs';
import { buildEnglishPlantPage } from '../scripts/lib/meta/en/plantPage.mjs';
import { plantPageKey } from '../scripts/lib/meta/ja/plantNames.mjs';

const ownerId = 'species-0910';
const plants = new Map([['コナラ','hostplant-901814'], ['スダジイ','hostplant-901815'], ['ヤマザクラ','hostplant-901816']]);
const read = (file) => Papa.parse(readFileSync(new URL('../normalized_data/' + file + '.csv', import.meta.url), 'utf8'), { header: true, skipEmptyLines: true }).data;
const rawOwner = read('insects').filter(r => r.insect_id === ownerId);
const rawHosts = read('hostplants').filter(r => r.insect_id === ownerId);
const rawNotes = read('general_notes').filter(r => r.insect_id === ownerId);
const { insects, hostPlantsMap } = buildInsectRecords({ insectsData: rawOwner, hostplantsData: rawHosts, generalNotesData: rawNotes });
const owner = insects[0];
const index = makeNamedSubstrateMetaInsectIndex(insects, plantPageKey);
const relation = (plantName, insect = owner, other = []) => describePlantRelations({ plantName, relatedInsects: [insect, ...other], plantDetail: {} });

test('H0910 named substrate static membership is three existing plants only, with no ordinary plant host membership', () => {
  assert.equal(rawOwner.length,1);
  assert.equal(rawHosts.length,5);
  assert.equal(rawNotes.length,2);
  for (const [plant, id] of plants) {
    assert.deepEqual(index(plant).map(i => i.id),[ownerId]);
    assert.deepEqual(namedSubstrateMetaRecordsForPlant(owner,plant,plantPageKey).map(r => r.recordId),[id]);
    assert.equal(hostPlantsMap.has(plant),false);
    const r=relation(plant);
    assert.equal(r.hasSubstrate,true);
    assert.equal(r.substrateEntries.length,1);
    assert.equal(r.hostInsects.length,0);
    assert.equal(r.plantUseInsects.length,0);
    assert.match(r.relationSummary,/枯死木等の利用記録1種（摂食未確認）/);
    const html=renderNamedSubstrateMetaSection(r.substrateEntries,'ja');
    assert.match(html,/data-plant-relation="substrate"/);
    assert.match(html,/摂食は確認されていない/);
    assert.match(html,/樹皮下/);
    assert.match(html,/幼虫/);
    assert.match(html,/日本産蛾類標準図鑑3/);
    assert.match(html,/標準図鑑Ⅲ p.214/);
    assert.ok(buildPlantCitationEntries([owner],plant).length > 0);
  }
  for (const plant of ['菌類に侵された枯れ木','朽ち木','カシ','サクラ']) assert.deepEqual(index(plant),[]);
  assert.throws(()=>makeNamedSubstrateMetaInsectIndex([owner,owner],plantPageKey),/Duplicate named-substrate/);
  assert.deepEqual(namedSubstrateMetaRecordsForPlant({...owner,id:'different-owner'},'コナラ',plantPageKey),[]);
});

test('a separate real same-plant host relation survives when exact substrate evidence also exists', () => {
  const other = normalizeHostRecord({plant_name:'コナラ',observation_type:'飼育',plant_part:'葉',life_stage:'幼虫',notes:'対照'});
  const combined = {...owner,hostPlantsDetailed:[...owner.hostPlantsDetailed,other]};
  const r=relation('コナラ',combined);
  assert.equal(r.hostInsects.length,1);
  assert.equal(r.plantUseInsects.length,1);
  assert.equal(r.substrateEntries.length,1);
  assert.equal(r.relationLabel(combined),'食草・寄主記録');
  const ordinary = {...owner,id:'unrelated',hostPlantsDetailed:[other],japaneseName:'別種'};
  const baseline = relation('コナラ',ordinary);
  assert.equal(baseline.hasSubstrate,undefined);
  assert.equal(baseline.hostInsects.length,1);
  const withBoth=relation('コナラ',owner,[ordinary]);
  assert.deepEqual(withBoth.plantUseInsects.map(i=>i.id),['unrelated']);
  assert.equal(withBoth.substrateEntries.length,1);
  const d=buildPlantDescriptions({name:'コナラ',relatedInsects:[owner,ordinary],relations:withBoth});
  assert.match(d.description,/コナラに関わる昆虫は2種/);
  assert.match(d.description,/枯死木等の利用記録1種（摂食未確認）/);
});

test('English static plant metadata keeps related count while separating the named nonfeeding owner', () => {
  const ownerHref='/en/moth/カノコマルハキバガ/';
  const hrefs=new Map([[ownerId,{cleanHref:ownerHref}]]);
  const syntheticHost = normalizeHostRecord({plant_name:'コナラ',observation_type:'飼育',plant_part:'葉',life_stage:'幼虫'});
  for (const [plant] of plants) {
    const html=buildEnglishPlantPage({canonicalName:plant,detail:{aliases:[],japaneseName:plant},relatedInsects:[owner],plantImageFiles:[],insectEntriesById:hrefs});
    assert.match(html,/<dt>Recorded insect associations<\/dt>\s*<dd>1<\/dd>/);
    const section=html.match(/<section class="substrate-evidence"[^>]*>[\s\S]*?<\/section>/)?.[0];
    assert.ok(section);
    assert.match(section,/Feeding not confirmed/);
    assert.match(section,/Larva/);
    assert.match(section,/Under bark/);
    assert.match(section,/標準図鑑Ⅲ p.214/);
    assert.ok(section.includes(ownerHref));
    assert.doesNotMatch(html,/<section class="related-insects"/);
    assert.doesNotMatch(html,/hasEcologicalInteraction/);
  }
  const combined={...owner,hostPlantsDetailed:[...owner.hostPlantsDetailed,syntheticHost]};
  const html=buildEnglishPlantPage({canonicalName:'コナラ',detail:{aliases:[],japaneseName:'コナラ'},relatedInsects:[combined],plantImageFiles:[],insectEntriesById:hrefs});
  const ordinary=html.match(/<section class="related-insects"[^>]*>[\s\S]*?<\/section>/)?.[0];
  assert.ok(ordinary?.includes('Host plant'));
  assert.ok(html.includes('data-plant-relation="substrate"'));
});
