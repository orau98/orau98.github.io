import {projectButterfly27Predecessor} from './helpers/butterfly27-single-successor.mjs';
import {projectPage104Predecessor} from './helpers/page104-successor.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Papa from 'papaparse';
import { normalizeHostRecord } from '../src/utils/hostRecord.js';
import { getHostPlantNoteCleanup } from '../src/utils/publicHostPlantNotes.js';
import { getPlantRecordRole, isFlowerVisitRecord } from '../src/utils/flowerVisitPlants.js';
import { convertNormalizedDataToStandardFormat } from '../src/utils/normalizedDataParser.js';
import { buildHostPlantDataset, buildFlowerVisitPlantDataset } from '../scripts/lib/dataLiteBuilders.mjs';
import { getPlantUsage, getPlantInsectUsage } from '../scripts/lib/plantUsage.mjs';
import { getQuizHostPlantRecords, buildQuizQuestions, QUIZ_MODES } from '../src/utils/quiz.js';
import { getCollectionPresentation, getCollectionRecordLabel } from '../src/utils/plantCollectionPresentation.js';
import { collectionMetaRecordsForPlant, getStaticPlantRelation, renderCollectionMetaSection } from '../scripts/lib/collectionMeta.mjs';

const read = (file) => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const readCsv = (file) => Papa.parse(read(file), {header:true,skipEmptyLines:true}).data;
const ledger = JSON.parse(read('data/source_audits/nonfeeding-roles-direct-2026-12-23.json'));
const changes = ledger.changes;
const guardMap = new Map(changes.map(x => [x.id, x]));
const exactIds = [
  'hostplant-005528','hostplant-005529','hostplant-005530','hostplant-005531',
  'hostplant-005830','hostplant-006213','hostplant-005325','hostplant-butterfly-audit-20260704-0016',
  'host-literature-20261124-018','host-society-journals-20261124-020',
  'host-society-journals-20261124-023','host-society-journals-20261124-024',
  'host-society-journals-20261124-025','host-society-journals-20261124-031',
  'host-society-journals-20261124-034','host-literature-recheck-20261125-003',
  'host-literature-recheck-20261125-004','host-literature-recheck-20261125-007',
];
const rows = readCsv('normalized_data/hostplants.csv');
const byId = new Map(rows.map(r=>[r.record_id,r]));
const insects = readCsv('normalized_data/insects.csv');
const yList = JSON.parse(read('normalized_data/ylist-lite.json'));
const profiles = readCsv('normalized_data/plant_profiles.csv');
const parse = (records) => Object.values(convertNormalizedDataToStandardFormat(insects,records,[])).flat();
const pairSet = (m) => new Set(Object.entries(m).flatMap(([plant,ids])=>ids.map(id=>plant+'\0'+id)));
const minus = (a,b) => [...a].filter(x=>!b.has(x)).sort();
const collect = (d) => pairSet(Object.fromEntries(Object.entries(d.plantDetails).map(([p,x])=>[p,x.collectionInsects||[]])));
const keyOf = (x,ds) => {
  const n=x.replace(/（[^）]*科[^）]*）$/,'');
  return ds.aliasToCanonical[n]||n;
};

test('exact 18 successor rows and independent feeding guards are immutable and mirror-safe',()=>{
  assert.deepEqual([...guardMap.keys()].sort(),exactIds.slice().sort());
  assert.equal(changes.filter(x=>x.after.observation_type==='産卵植物').length,15);
  assert.equal(changes.filter(x=>x.after.observation_type==='採集植物').length,3);
  assert.equal(changes.filter(x=>!x.before.observation_type).length,7);
  assert.equal(rows.length,byId.size);
  assert.equal(read('normalized_data/hostplants.csv'),read('public/hostplants.csv'));
  for(const c of changes){
    assert.deepEqual(projectPage104Predecessor(byId.get(c.id)),c.after,c.id);
    assert.equal(c.before.record_id,c.after.record_id,c.id);
    for(const field of ['insect_id','plant_name','plant_family','plant_part','reference'])assert.equal(c.before[field],c.after[field],c.id+':'+field);
    if(c.source_proposed_after)assert.equal(getHostPlantNoteCleanup(c.source_proposed_after.notes).note,c.after.notes,c.id);
    assert.equal(getHostPlantNoteCleanup(c.after.notes).note,c.after.notes,c.id);
    for(const p of c.independent_host_records||[])assert.deepEqual(projectPage104Predecessor(projectButterfly27Predecessor(byId.get(p.record_id))),p,p.record_id);
  }
});

test('18 source roles only, protected feeding, canonical reverse, network/quiz inputs remain distinct',()=>{
  const prior=rows.map(r=>guardMap.get(r.record_id)?.before||r);
  let changed=0;
  for(let i=0;i<rows.length;i++){
    const a=getPlantRecordRole(normalizeHostRecord(prior[i]));
    const b=getPlantRecordRole(normalizeHostRecord(rows[i]));
    if(a!==b){assert(guardMap.has(rows[i].record_id));assert.equal(a,'host');assert.equal(b,'collection');changed++}
    else assert(!guardMap.has(rows[i].record_id));
  }
  assert.equal(changed,18);
  const old=parse(prior), next=parse(rows);
  assert.deepEqual(old.map(x=>x.id),next.map(x=>x.id));
  const nextById=new Map(next.map(x=>[x.id,x]));
  const oldDs=buildHostPlantDataset(old,yList,profiles),newDs=buildHostPlantDataset(next,yList,profiles);
  assert.deepEqual(oldDs.deadLeafPlants,newDs.deadLeafPlants);
  assert.deepEqual(buildFlowerVisitPlantDataset(old,yList),buildFlowerVisitPlantDataset(next,yList));
  const oldHost=pairSet(oldDs.hostPlantsMap),newHost=pairSet(newDs.hostPlantsMap);
  const expectedRemoved=['クヌギ\0クロシジミ','コナラ\0クロシジミ','アキグミ\0クロシジミ','ススキ\0クロシジミ','エゾツツジ\0カラフトルリシジミ','チガヤ\0クロコノマチョウ','サトウキビ\0オガサワラセセリ','ガガイモ\0アサギマダラ','セイヨウミヤコグサ\0ウラナミシジミ'].sort();
  assert.deepEqual(minus(oldHost,newHost),expectedRemoved);
  assert.deepEqual(minus(newHost,oldHost),[]);
  const oldCollected=collect(oldDs),newCollected=collect(newDs);
  assert.deepEqual(minus(oldCollected,newCollected),[]);
  const expectedCollections=[...new Set(changes.map(c=>keyOf(c.after.plant_name,newDs)+'\0'+nextById.get(c.after.insect_id).name))].sort();
  assert.deepEqual(minus(newCollected,oldCollected),expectedCollections);
  assert.equal(expectedCollections.length,17);
  const quizCount = arr=>arr.reduce((n,i)=>n+getQuizHostPlantRecords(i).length,0);
  assert.equal(quizCount(old)-quizCount(next),10);
  for(const c of changes){
    const i=nextById.get(c.after.insect_id);
    const r=i.hostPlantsDetailed.find(x=>x.recordId===c.id);
    assert(r,c.id);
    assert.equal(r.observationType,c.after.observation_type,c.id);
    assert.equal(getPlantRecordRole(r),'collection',c.id);
    assert.equal(isFlowerVisitRecord(r),false,c.id);
    const canonical=keyOf(c.after.plant_name,newDs);
    const known=getPlantInsectUsage(i,canonical,(x)=>keyOf(x,newDs));
    assert.equal(known.collection,true,c.id);
    assert.equal(known.host,c.canonical_pair_preserved,c.id);
    if(c.canonical_pair_preserved)assert(newDs.hostPlantsMap[canonical].includes(i.name),c.id);
    const sourceRecords=collectionMetaRecordsForPlant(i,canonical,newDs.plantDetails[canonical],x=>keyOf(x,newDs));
    assert(sourceRecords.some(x=>x.recordId===c.id),c.id);
    const staticRelation=getStaticPlantRelation(i,canonical,newDs.plantDetails[canonical],x=>keyOf(x,newDs));
    assert(staticRelation.records.some(x=>x.recordId===c.id),c.id);
    assert.equal(staticRelation.isUse,c.canonical_pair_preserved,c.id);

    for(const locale of ['ja','en']){
      const rendered=renderCollectionMetaSection([{name:i.name,records:sourceRecords}],locale,'plant');
      assert(rendered.includes('data-plant-relation="collection"'),c.id);
      if(c.after.observation_type==='産卵植物')assert(rendered.includes(locale==='ja'?'産卵':'Oviposition'),c.id);
      assert(rendered.includes('collection-source'),c.id);
    }
  }
});

test('explicit roles win over stale flower hints; same plant independent host survives; both quiz modes',()=>{
  const plant='産卵のみの植物';
  const record={name:plant,observationType:'産卵植物',lifeStage:'成虫',plantPart:'花',isFlowerVisit:true};
  assert.equal(getPlantRecordRole(record),'collection');
  assert.equal(getPlantRecordRole({...record,observationType:'採集植物'}),'collection');
  const independent={name:'クヌギ',family:'ブナ科',observationType:'野外（国内）',lifeStage:'幼虫',plantPart:'葉'};
  const target={id:'target',name:'対象蝶',type:'butterfly',family:'シジミチョウ科',hostPlantsDetailed:[record,independent,{...independent,observationType:'産卵植物',lifeStage:'卵'}]};
  assert.deepEqual(getPlantUsage(target).hostPlants,['クヌギ']);
  assert.deepEqual(getPlantUsage(target).collectionPlants,[plant,'クヌギ']);
  assert.equal(getQuizHostPlantRecords(target).length,1);
  const others=['ススキ','アキグミ','ガガイモ','チガヤ'].map((name,j)=>({id:'d'+j,name:'蝶'+j,type:'butterfly',family:['タテハチョウ科','アゲハチョウ科','セセリチョウ科','シロチョウ科'][j],hostPlantsDetailed:[{name,lifeStage:'幼虫'}]}));
  for(const mode of Object.values(QUIZ_MODES)){
    const questions=buildQuizQuestions({butterflies:[target,...others],mode,questionCount:20,seed:42});
    assert(questions.length>0);
    for(const q of questions){
      assert.notEqual(q.prompt.plantName,plant);
      assert.notEqual(q.explanation.correctLabel,plant);
      assert(!q.options.some(x=>x.name===plant||x.label===plant));
    }
  }
  assert.equal(getCollectionRecordLabel(record,'ja'),'産卵');
  assert.equal(getCollectionRecordLabel(record,'en'),'Oviposition');
  assert(getCollectionPresentation('ja',[record]).qualifier.includes('摂食を示すものではありません'));
  assert(getCollectionPresentation('en',[record]).qualifier.includes('do not establish feeding'));
  assert.equal(getPlantRecordRole({name:'クヌギ',notes:'採集',lifeStage:'幼虫'}),'host');
});
