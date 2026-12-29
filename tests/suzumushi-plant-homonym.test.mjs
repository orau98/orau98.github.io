import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';
import Papa from 'papaparse';
import { projectPlantNamePriorRows } from '../scripts/lib/plantNameHistory.mjs';
import { projectPendingRebasedFile } from '../scripts/lib/pendingEightHistory.mjs';
import { buildHostPlantDataset, buildFlowerVisitPlantDataset } from '../scripts/lib/dataLiteBuilders.mjs';
import { buildPlantCanonicalMaps, mergePlantEntries } from '../src/utils/plantListMerge.js';
import { resolveHostPlantHomonym, isUnambiguousPlantAlias, unambiguousPlantAliases } from '../src/utils/plantNameUtils.js';
import { getPublicHostPlantEvidenceNotes } from '../src/utils/publicHostPlantNotes.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const readCSV = (name) => Papa.parse(read(name), {header:true, skipEmptyLines:true}).data;
const orchid = 'セイタカスズムシソウ';
const acanth = 'コダチスズムシソウ';
const short = 'セイタカスズムシ';
const disputed = [orchid, short];
const expectedPair = [orchid, acanth].sort();
const oldRow = {"record_id":"hostplant-006016","insect_id":"species-20317","plant_name":"セイタカスズムシソウ","plant_family":"ラン科","observation_type":"","plant_part":"","life_stage":"幼虫","reference":"日本産蝶類標準図鑑","notes":""};
const correctedRow = {"record_id":"hostplant-006016","insect_id":"species-20317","plant_name":"コダチスズムシソウ","plant_family":"キツネノマゴ科","observation_type":"文献","plant_part":"","life_stage":"幼虫","reference":"日本産蝶類標準図鑑","notes":"原典のセイタカスズムシソウ（キツネノマゴ科）はコダチスズムシソウの別名（白水2006 p.197）"};
const holdRow = {"record_id":"hostplant-006021","insect_id":"species-20318","plant_name":"セイタカスズムシソウ","plant_family":"ラン科","observation_type":"","plant_part":"","life_stage":"幼虫","reference":"日本産蝶類標準図鑑","notes":""};
const mothRow = {"record_id":"hostplant-001453","insect_id":"species-4054","plant_name":"コダチスズムシソウ","plant_family":"キツネノマゴ科","observation_type":"文献","plant_part":"","life_stage":"幼虫","reference":"日本産蛾類標準図鑑1","notes":"原典のセイタカスズムシソウ（キツネノマゴ科）はコダチスズムシソウの別名"};
const config = JSON.parse(read('normalized_data/plant_name_homonyms.json'));

function differingKeys(before, after) {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter(key => JSON.stringify(before[key]) !== JSON.stringify(after[key])).sort();
}

// Build with the existing family-aware mechanism and the same source code,
// but a temporary copy of the homonym table without the two new names.
// This is a counterfactual baseline, not a second global alias implementation.
async function loadBaseline(t) {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'plant-homonym-regression-'));
  t.after(() => fs.rmSync(scratch, {recursive:true, force:true}));
  fs.writeFileSync(path.join(scratch, 'package.json'), '{"type":"module"}\n');
  for (const rel of [
    'scripts/lib/dataLiteBuilders.mjs',
    'src/utils/hostResource.js',
    'src/utils/sourceNonfeedingEvidence.js',
    'src/utils/flowerVisitPlants.js',
    'src/utils/plantNameUtils.js',
    'src/utils/plantListMerge.js',
  ]) {
    const destination = path.join(scratch, rel);
    fs.mkdirSync(path.dirname(destination), {recursive:true});
    fs.copyFileSync(path.join(root, rel), destination);
  }
  const table = {...config};
  disputed.forEach(name => delete table[name]);
  fs.mkdirSync(path.join(scratch, 'normalized_data'), {recursive:true});
  fs.writeFileSync(path.join(scratch,'normalized_data/plant_name_homonyms.json'), JSON.stringify(table));
  const load = rel => import(pathToFileURL(path.join(scratch,rel)).href);
  return {
    ...await load('scripts/lib/dataLiteBuilders.mjs'),
    ...await load('src/utils/plantListMerge.js'),
    ...await load('src/utils/plantNameUtils.js'),
  };
}

// Match build-data-lite.mjs's family-ambiguity filtering and scientific alias augmentation.
function augmentYList(lite, api) {
  const plants = Object.fromEntries(Object.entries(lite.plants).map(([name, detail]) =>
    [name, {...detail, aliases:(detail.aliases || []).filter(api.isUnambiguousPlantAlias)}]));
  const buckets = new Map();
  for (const [canonical, detail] of Object.entries(plants)) {
    const scientificName = String(detail?.scientificName || '').trim();
    if (!canonical || !scientificName) continue;
    const normalized = scientificName.replace(/\s+/g,' ')
      .replace(/\s+(subsp\.|var\.|f\.)\s+[A-Za-z-]+.*$/i,'').trim();
    for (const alias of new Set([scientificName,normalized].filter(Boolean))) {
      if (!buckets.has(alias)) buckets.set(alias, new Set());
      buckets.get(alias).add(canonical);
    }
  }
  const aliases = api.unambiguousPlantAliases(lite.aliasToCanonical);
  for (const [alias, canonicals] of buckets) {
    if (canonicals.size === 1 && !aliases[alias]) aliases[alias] = [...canonicals][0];
  }
  return {...lite, plants, aliasToCanonical:aliases};
}
function project(insects, rows) {
  const byInsect = new Map();
  for (const row of rows) {
    if (!byInsect.has(row.insect_id)) byInsect.set(row.insect_id, []);
    byInsect.get(row.insect_id).push({
      recordId:row.record_id, name:row.plant_name, family:row.plant_family,
      observationType:row.observation_type, plantPart:row.plant_part, lifeStage:row.life_stage,
      reference:row.reference, notes:row.notes,
    });
  }
  return insects.map(row => ({name:row.japanese_name, hostPlantsDetailed:byInsect.get(row.insect_id)||[]}));
}
function makeDataset(api, insects, rows, ylist, profiles) {
  const projected = project(insects,rows);
  const dataset = api.buildHostPlantDataset(projected, augmentYList(ylist,api), profiles);
  const flowering = api.buildFlowerVisitPlantDataset(projected,dataset.resolvedYList);
  const merged = api.mergePlantEntries({plantDetails:dataset.plantDetails,hostPlants:dataset.hostPlantsMap,flowerVisitPlants:flowering});
  return {...dataset,flowering,merged,canonicalMaps:api.buildPlantCanonicalMaps(dataset.plantDetails)};
}
const afterAPI = {buildHostPlantDataset,buildFlowerVisitPlantDataset,buildPlantCanonicalMaps,mergePlantEntries,
  isUnambiguousPlantAlias,unambiguousPlantAliases};

test('セイタカスズムシ names resolve by plant family without global alias redirects', () => {
  for (const name of disputed) {
    assert.deepEqual(config[name], {'ラン科':orchid,'キツネノマゴ科':acanth});
    assert.equal(resolveHostPlantHomonym(name,'ラン科'),orchid);
    assert.equal(resolveHostPlantHomonym(name,'キツネノマゴ科'),acanth);
    assert.equal(resolveHostPlantHomonym(name,''),name);
    assert.equal(isUnambiguousPlantAlias(name),false);
  }
  assert.equal(resolveHostPlantHomonym('タカノツメ','ベンケイソウ科'),'オノマンネングサ');
});

test('Dec 23 projection changes exactly the two plant identities and no other host or visit map', async t => {
  const csv='normalized_data/hostplants.csv';
  assert.equal(read(csv),read('public/hostplants.csv'));
  // Reproduce the Dec 23 baseline without losing the later verified replacement.
  const reviewedDec27=projectPendingRebasedFile(csv,read(csv),{strict:true,liveOnly:true});
  const afterRows=projectPlantNamePriorRows(Papa.parse(reviewedDec27,{header:true,skipEmptyLines:true}).data);
  const byId = id=>afterRows.filter(row=>row.record_id===id);
  assert.deepEqual(byId(correctedRow.record_id),[correctedRow]);
  assert.deepEqual(byId(holdRow.record_id),[holdRow]); // unchanged evidentiary hold, not a confirmation
  assert.deepEqual(byId(mothRow.record_id),[mothRow]);
  const beforeRows=afterRows.map(row=>row.record_id===correctedRow.record_id?oldRow:row);
  assert.equal(beforeRows.length,afterRows.length);
  assert.equal(beforeRows.filter((row,i)=>JSON.stringify(row)!==JSON.stringify(afterRows[i])).length,1);
  const insects=readCSV('normalized_data/insects.csv');
  const profiles=readCSV('normalized_data/plant_profiles.csv');
  const ylist=JSON.parse(read('normalized_data/ylist-lite.json'));
  const before=makeDataset(await loadBaseline(t),insects,beforeRows,ylist,profiles);
  const after=makeDataset(afterAPI,insects,afterRows,ylist,profiles);
  assert.deepEqual(differingKeys(before.hostPlantsMap,after.hostPlantsMap),expectedPair);
  assert.deepEqual(differingKeys(before.plantDetails,after.plantDetails),expectedPair);
  assert.deepEqual(differingKeys(before.merged,after.merged),expectedPair);
  assert.deepEqual(differingKeys(before.flowering,after.flowering),[]);
  assert.deepEqual(differingKeys(before.deadLeafPlants,after.deadLeafPlants),[]);
  assert.deepEqual(differingKeys(before.aliasToCanonical,after.aliasToCanonical),disputed.slice().sort());
  assert.deepEqual(differingKeys(before.resolvedYList.aliasToCanonical,after.resolvedYList.aliasToCanonical),disputed.slice().sort());
  assert.deepEqual(differingKeys(before.resolvedYList.plants,after.resolvedYList.plants),expectedPair);
  assert.deepEqual(after.hostPlantsMap[orchid],['アオタテハモドキ']);
  assert.deepEqual([...after.hostPlantsMap[acanth]].sort(),['オキナワトガリヒメシャク','タテハモドキ'].sort());
  assert.deepEqual(after.merged[orchid],after.hostPlantsMap[orchid]);
  assert.deepEqual(after.merged[acanth],after.hostPlantsMap[acanth]);
  assert.equal(Object.keys(after.merged).length,Object.keys(before.merged).length+1);
  for (const [name,family,latin] of [[orchid,'ラン科','Liparis makinoana'],[acanth,'キツネノマゴ科','Strobilanthes glandulifera']]) {
    const detail=after.plantDetails[name];
    assert.equal(detail.family,family);
    assert.equal(detail.scientificName,latin);
    const {aliases:_,...beforeFacts}=before.plantDetails[name];
    const {aliases:__,...afterFacts}=detail;
    assert.deepEqual(afterFacts,beforeFacts);
    assert.deepEqual(detail.aliases,[name]);
    assert.equal(after.canonicalMaps.aliasToCanonical.get(name),name);
    assert.equal(after.canonicalMaps.normalizedToCanonical.get(name),name);
  }
  for (const name of disputed) assert.equal(after.resolvedYList.aliasToCanonical[name],undefined);
  assert.equal(after.canonicalMaps.aliasToCanonical.get(short),undefined);
  assert.equal(after.canonicalMaps.normalizedToCanonical.get(short),undefined);
  for (const row of [correctedRow,mothRow]) {
    const rendered=getPublicHostPlantEvidenceNotes([{name:row.plant_name,notes:row.notes}]);
    assert.ok(rendered.some(note=>note.includes('セイタカスズムシソウ（キツネノマゴ科）')));
  }
});

test('白水198頁の飼育記録をスズムシバナに限定し、同名のランは別に保持する', () => {
  const rows=readCSV('normalized_data/hostplants.csv');
  const current=makeDataset(afterAPI,readCSV('normalized_data/insects.csv'),rows,
    JSON.parse(read('normalized_data/ylist-lite.json')),readCSV('normalized_data/plant_profiles.csv'));
  const evidence=rows.filter(row=>row.insect_id==='species-20318' && row.reference==='日本産蝶類標準図鑑');
  assert.deepEqual(evidence.filter(r=>r.observation_type==='飼育').map(r=>r.plant_name).sort(),
    ['オギノツメ','スズムシバナ','スズメノトウガラシ','グンバイヒルガオ'].sort());
  assert.deepEqual(evidence.filter(r=>r.observation_type==='文献').map(r=>r.plant_name).sort(),
    ['キンギョソウ','ムシクサ','オオバコ'].sort());
  assert.ok(!evidence.some(r=>[orchid,'ハグロソウ','イワダレソウ'].includes(r.plant_name)));
  assert.ok(!rows.some(r=>r.record_id===holdRow.record_id));
  assert.equal(current.plantDetails[orchid].family,'ラン科');
  assert.ok(!current.hostPlantsMap[orchid]?.includes('アオタテハモドキ'));
  assert.ok(current.hostPlantsMap.スズムシバナ.includes('アオタテハモドキ'));
  const leaf = rows.find(row => row.record_id === 'host-shirozu-hara-r21-01');
  assert.equal(leaf.plant_name, acanth);
  assert.equal(leaf.plant_family, 'キツネノマゴ科');
  assert.match(leaf.notes, /キツネノマゴ科のセイタカスズムシソウ/);
  assert.ok(!current.hostPlantsMap[orchid]?.includes('コノハチョウ'));
  assert.deepEqual([...current.hostPlantsMap[acanth]].sort(),['オキナワトガリヒメシャク','タテハモドキ','コノハチョウ'].sort());
});

test('both disputed spellings keep larval and adult flower records separate by family', () => {
  const ylist=JSON.parse(read('normalized_data/ylist-lite.json'));
  for (const label of disputed) {
    const insects=[['甲','ラン科'],['乙','キツネノマゴ科']].map(([name,family])=>({
      name, hostPlantsDetailed:[
        {name:label,family,lifeStage:'幼虫',plantPart:'葉'},
        {name:label,family,lifeStage:'成虫',plantPart:'花'},
      ],
    }));
    const base=buildHostPlantDataset(insects,augmentYList(ylist,afterAPI));
    assert.deepEqual(base.hostPlantsMap,{[orchid]:['甲'],[acanth]:['乙']});
    const flowers=buildFlowerVisitPlantDataset(insects,base.resolvedYList);
    assert.deepEqual(flowers,{[orchid]:['甲'],[acanth]:['乙']});
  }
});
