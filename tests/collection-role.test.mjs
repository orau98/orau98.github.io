import {projectPrimary12PriorCsv} from './helpers/primary12-successor.mjs';
import {glenea16,projectGleneaPredecessor} from '../scripts/lib/gleneaUnconfirmedHistory.mjs';
import {projectPage104Predecessor} from './helpers/page104-successor.mjs';
import {projectToPriorPrey11} from './helpers/nonplant-data11-successor.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import Papa from 'papaparse';
import {buildFlowerVisitMap, getPlantRecordRole, isFlowerVisitRecord} from '../src/utils/flowerVisitPlants.js';
import {getFoodWebPlantRole} from '../src/utils/foodWebRelations.js';
import {normalizeHostRecord} from '../src/utils/hostRecord.js';
import {isCollectionPlantRecord, isPlantHostRecord} from '../src/utils/hostResource.js';
import {getDetailHostNames} from '../src/utils/relatedInsects.js';
import {buildPlantDisplayData} from '../src/utils/insectCardData.js';
import {hostMapOptions} from '../src/utils/inaturalist.js';
import {getQuizHostPlantRecords} from '../src/utils/quiz.js';
import {buildInsectStructuredData} from '../src/utils/speciesStructuredData.js';
import {mergePlantEntries} from '../src/utils/plantListMerge.js';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {buildPlantPath} from '../src/utils/siteTaxonomy.js';
import {buildInsectPath} from '../src/utils/insectSlug.js';
import {getCollectionInsectList, getCollectionPlantList, getCollectionPresentation} from '../src/utils/plantCollectionPresentation.js';
import {buildFlowerVisitPlantDataset, buildHostPlantDataset, collectPlantPageNames} from '../scripts/lib/dataLiteBuilders.mjs';
import {getPlantInsectUsage, getPlantUsage, getSubstrateLabels, uniqueInsects} from '../scripts/lib/plantUsage.mjs';

const make = (plant_name, observation_type, plant_part = '葉', life_stage = '成虫', notes = '') =>
  normalizeHostRecord({plant_name, observation_type, plant_part, life_stage, notes});
const norm = (value) => String(value || '').replace(/[(（][^）)]*[）)]/g, '').trim();
const csv = (name) => Papa.parse(readFileSync(new URL('../normalized_data/'+name, import.meta.url), 'utf8'),
  {header:true,skipEmptyLines:true}).data;
const ylist = JSON.parse(readFileSync(new URL('../normalized_data/ylist-lite.json', import.meta.url), 'utf8'));
const selected = [
  ['hostplant-004721','species-10159','オキナワツマキヒラタチビタマムシ','アマシバ','アマシバ',13,14],
  ['hostplant-tamamushi-10116-ryukyu-enoki','species-10116','リュウキュウナガタマムシ','リュウキュウエノキ','クワノハエノキ',13,14],
  ['hostplant-tamamushi-21767-yachidamo','species-21767','コウヨウナガタマムシ','ヤチダモ','ヤチダモ',27,28],
];

test('an explicit collecting record remains a plant but is not host feeding or visiting, even on a flower or named dead leaf', () => {
  const collection = make('ススキ','採集植物','花');
  assert.equal(isPlantHostRecord(collection),true);
  assert.equal(isCollectionPlantRecord(collection),true);
  assert.equal(isFlowerVisitRecord(collection),false);
  assert.equal(isFlowerVisitRecord({...collection,isFlowerVisit:true}),false);
  assert.equal(getPlantRecordRole(collection),'collection');
  assert.equal(getPlantRecordRole(make('ノブドウ','採集植物','枯れ葉')),'collection');
  assert.equal(getPlantRecordRole(make('落葉','採集植物','枯れ葉')),'other');
  assert.equal(getPlantRecordRole(make('アオキ','野外（国内）','葉','成虫','葉で採集後、その場で後食を観察。')),'host');
  assert.equal(getPlantRecordRole(make('カエデ','採集植物か不明','葉')),'host');
});

test('ordinary wild feeding, captive feeding, flower and flower consumption, dead leaves and other substrates keep their established roles', () => {
  for (const [record, expected] of [
    [make('ススキ','野外（国内）'),'host'],
    [make('コナラ','飼育','葉','幼虫'),'host'],
    [make('オオバコ','文献','',''),'host'],
    [make('ハマボウ','野外（国内）','花弁','成虫','成虫が花弁を摂食した'),'host'],
    [make('ノブドウ','野外（国内）','花'),'flower'],
    [make('ノブドウ','野外（国内）','枯れ葉','幼虫'),'deadLeaf'],
    [make('カワラタケ','野外（国内）','材部','幼虫'),'other'],
  ]) assert.equal(getPlantRecordRole(record),expected);
});

test('old host arrays cannot relabel a collection-only detailed plant; unrelated old records still work', () => {
  const collection = make('ススキ','採集植物','花');
  const insect = {name:'甲虫A',hostPlants:['ススキ'],hostPlantsDetailed:[collection]};
  assert.deepEqual(buildPlantDisplayData(insect),{hostNames:[],flowerNames:[]});
  assert.deepEqual(getDetailHostNames(insect),[]);
  assert.deepEqual(getDetailHostNames({hostPlants:['コナラ'],hostPlantsDetailed:[]}),['コナラ']);
  assert.deepEqual(getSubstrateLabels({hostPlantsDetailed:[make('ノブドウ','採集植物','枯れ葉')]}),[]);
  assert.deepEqual(buildFlowerVisitMap([insect]),{});
});

test('collection is not herbivory in search metadata, host map choices, or the larval feeding quiz', () => {
  const insect = {id:'test-A',name:'甲虫A',type:'beetle',scientificName:'Genus species',
    hostPlants:['ノブドウ','ススキ'],
    hostPlantsDetailed:[make('ノブドウ','採集植物','葉','幼虫'),make('ススキ','野外（国内）','葉','幼虫')]};
  assert.deepEqual(hostMapOptions(insect,[],{}).map(x=>x.label),['ススキ']);
  assert.deepEqual(getQuizHostPlantRecords(insect).map(x=>x.name),['ススキ']);
  const schema=buildInsectStructuredData(insect);
  assert.deepEqual(schema.hasEcologicalInteraction.map(x=>x.participantOrganism.name),['ススキ']);
});

test('the same plant can separately be a host, flower, collection, and dead leaf relation for one insect without inflating totals', () => {
  const insect = {name:'甲虫A', id:'test-A', hostPlantsDetailed:[
    make('ススキ','採集植物','花'), make('ススキ','採集植物','葉'),
    make('ススキ','野外（国内）','葉','幼虫'),make('ススキ','野外（国内）','花'),
    make('ススキ','野外（国内）','枯れ葉','幼虫'),
  ]};
  const usage=getPlantUsage(insect,norm);
  assert.deepEqual(usage,{hostPlants:['ススキ'],flowerPlants:['ススキ'],deadLeafPlants:['ススキ'],collectionPlants:['ススキ']});
  assert.deepEqual(getPlantInsectUsage(insect,'ススキ（イネ科）',norm),{host:true,flower:true,deadLeaf:true,collection:true});
  const ds=buildHostPlantDataset([insect,insect]);
  assert.deepEqual(ds.hostPlantsMap['ススキ'],['甲虫A']);
  assert.deepEqual(ds.deadLeafPlants['ススキ'],['甲虫A']);
  assert.deepEqual(ds.plantDetails['ススキ'].collectionInsects,['甲虫A']);
  const flowers=buildFlowerVisitPlantDataset([insect,insect]);
  assert.deepEqual(flowers['ススキ'],['甲虫A']);
  assert.deepEqual(mergePlantEntries({hostPlants:ds.hostPlantsMap,flowerVisitPlants:flowers,deadLeafPlants:ds.deadLeafPlants,plantDetails:ds.plantDetails})['ススキ'],['甲虫A']);
  assert.equal(uniqueInsects([insect,insect]).length,1);
});

test('collection-only profile is still discoverable, preserves aliases, and keeps the Japanese and English URL contract', () => {
  const insect={id:'test-A',name:'ミズキタマムシ',type:'beetle',hostPlantsDetailed:[make('アマシバ','採集植物')]};
  const ds=buildHostPlantDataset([insect]);
  assert.deepEqual(ds.hostPlantsMap,{});
  assert.deepEqual(ds.plantDetails['アマシバ'].collectionInsects,[insect.name]);
  assert.deepEqual(collectPlantPageNames(ds.hostPlantsMap,ds.plantDetails),['アマシバ']);
  for(const [locale,prefix] of [['ja',''],['en','/en']]){
    assert.equal(decodeURI(buildPlantPath('アマシバ',locale)),prefix+'/plant/アマシバ/');
    assert.equal(decodeURI(buildInsectPath(insect,locale)),prefix+'/beetle/ミズキタマムシ/');
    assert.equal(decodeURI(buildPlantPath('リュウキュウエノキ',locale)),prefix+'/plant/リュウキュウエノキ/');
  }
});

test('bilingual collection display model uses a separate label, original evidence and the existing canonical paths', () => {
  const plantDetails={クワノハエノキ:{aliases:['リュウキュウエノキ'],collectionInsects:['リュウキュウナガタマムシ']}};
  const collection={...make('リュウキュウエノキ','採集植物'),'recordId':'collection-id'};
  const insect={id:'species-10116',name:'リュウキュウナガタマムシ',type:'beetle'};
  for(const [locale,prefix,insectHeading,plantHeading,qualifier] of [
    ['ja','','採集植物','この植物で採集された昆虫',/摂食を示すものではありません/],
    ['en','/en','Plants on which insects were collected','Insects collected on this plant',/do not establish feeding/],
  ]){
    const copy=getCollectionPresentation(locale);
    assert.equal(copy.insectHeading,insectHeading);
    assert.equal(copy.plantHeading,plantHeading);
    assert.match(copy.qualifier,qualifier);
    const [link]=getCollectionPlantList([collection,make('コナラ','野外（国内）')],plantDetails,locale);
    assert.equal(link.name,'リュウキュウエノキ');
    assert.equal(link.canonical,'クワノハエノキ');
    assert.equal(decodeURI(link.href),prefix+'/plant/クワノハエノキ/');
    assert.deepEqual(link.records,[collection]);
    const [reverse]=getCollectionInsectList(plantDetails.クワノハエノキ,[insect],locale);
    assert.equal(decodeURI(reverse.href),prefix+'/beetle/リュウキュウナガタマムシ/');
    const [ambiguous]=getCollectionInsectList(plantDetails.クワノハエノキ,[insect,{...insect,id:'different-taxon'}],locale);
    assert.equal(ambiguous.href,null);
  }
});

test('four real release records retain raw evidence and plant names, lose only the mistaken host relation, and preserve the related total and route names',()=>{
  // This historical fixture describes the four original collection records.
  // Restore only the exact, independently audited successor rows; the
  // dedicated nonfeeding-role regression checks their current representation.
  const live=Papa.parse(projectPrimary12PriorCsv(readFileSync(new URL('../normalized_data/hostplants.csv', import.meta.url), 'utf8')), {header:true,skipEmptyLines:true}).data;
  const liveById=new Map(live.map(r=>[r.record_id,r]));
  for(const c of glenea16)assert.deepEqual(liveById.get(c.id),c.after,c.id);
  const sugi165=JSON.parse(readFileSync(new URL('../data/source_audits/sugi165-pupa-original-2026-12-23.json',import.meta.url),'utf8'));
  assert.equal(sugi165.id,'hostplant-906664');
  assert.deepEqual(liveById.get(sugi165.id),sugi165.after,sugi165.id);
  const currentRows=projectToPriorPrey11(live.map(row=>row.record_id===sugi165.id?sugi165.before:row).map(projectGleneaPredecessor).map(projectPage104Predecessor));
  const later=JSON.parse(readFileSync(new URL('../data/source_audits/nonfeeding-roles-direct-2026-12-23.json',import.meta.url),'utf8'));
  const byId=new Map(currentRows.map(row=>[row.record_id,row]));
  const successor=new Map(later.changes.map(row=>[row.id,row]));
  assert.equal(successor.size,18);
  for(const [id,entry] of successor)assert.deepEqual(byId.get(id),entry.after,id);
  const hostRows=currentRows.map(row=>successor.get(row.record_id)?.before??row);
  const ledger=JSON.parse(readFileSync(new URL('../data/source_audits/short-source-host-original-2026-12-23.json',import.meta.url),'utf8'));
  const late=ledger.changes.filter(x=>x.id==='hostplant-906707');
  assert.equal(late.length,1);
  const [entry]=late;
  assert.equal(entry.before.observation_type,'');
  assert.deepEqual([entry.after.insect_id,entry.after.plant_name,entry.after.observation_type,entry.after.plant_part,entry.after.life_stage],['species-4468','イヌブナ','採集植物','材・枝','卵']);
  assert.deepEqual(hostRows.find(x=>x.record_id===entry.id),entry.after);
  assert.deepEqual(hostRows.filter(r=>r.observation_type==='採集植物').map(r=>r.record_id).sort(),[...selected.map(x=>x[0]),entry.id].sort());
  const result=convertNormalizedDataToStandardFormat(csv('insects.csv'),hostRows,csv('general_notes.csv'));
  const insects=Object.values(result).flat();
  const ds=buildHostPlantDataset(insects,ylist,csv('plant_profiles.csv'));
  const flowers=buildFlowerVisitPlantDataset(insects,ds.resolvedYList);
  const total=mergePlantEntries({hostPlants:ds.hostPlantsMap,flowerVisitPlants:flowers,deadLeafPlants:ds.deadLeafPlants,plantDetails:ds.plantDetails});
  const pages=collectPlantPageNames(ds.hostPlantsMap,ds.plantDetails,Object.keys(flowers));
  assert.deepEqual(Object.keys(ds.plantDetails).filter(k=>ds.plantDetails[k].collectionInsects?.length).sort(),[...selected.map(x=>x[4]),'イヌブナ'].sort());
  const yamamai=insects.find(x=>x.id==='species-4468');
  assert.equal(yamamai?.name,'ヤママユ');
  const oviposition=yamamai.hostPlantsDetailed.find(x=>x.recordId===entry.id);
  assert.ok(oviposition);
  assert.equal(getPlantRecordRole(oviposition),'collection');
  assert.equal(getFoodWebPlantRole(oviposition,oviposition.name),null);
  assert.equal(oviposition.lifeStage,'卵');
  assert.deepEqual(ds.plantDetails['イヌブナ'].collectionInsects,['ヤママユ']);
  assert.equal((ds.hostPlantsMap['イヌブナ']??[]).includes('ヤママユ'),false);
  assert.equal(total['イヌブナ'].includes('ヤママユ'),true);
  assert.equal(pages.includes('イヌブナ'),true);
  // Sugi (1987), p. 127: a larval food record on the same plant as the adult collection.
  const feeder = insects.find(x => x.id === 'species-4490');
  assert.equal(feeder?.name, 'サザナミスズメ');
  const records = feeder.hostPlantsDetailed.filter(r => r.recordId === 'host-sugi1987-p127-03-3');
  assert.equal(records.length, 1);
  const [food] = records;
  assert.deepEqual([food.name, food.observationType, food.lifeStage, food.reference],
    ['ヤチダモ', '文献', '幼虫', '日本産蛾類生態図鑑 p. 127']);
  assert.equal(getPlantRecordRole(food), 'host');
  assert.equal(getFoodWebPlantRole(food, food.name), 'host');
  assert.equal(ds.hostPlantsMap[food.name].filter(name => name === feeder.name).length, 1);
  assert.equal(total[food.name].filter(name => name === feeder.name).length, 1);
  for(const [rid,iid,species,original,plant,hosts,related] of selected){
    const insect=insects.find(x=>x.id===iid);
    assert.ok(insect,iid);
    const record=insect.hostPlantsDetailed.find(x=>x.recordId===rid);
    assert.equal(record.name,original);
    assert.equal(record.observationType,'採集植物');
    assert.equal(record.lifeStage,'成虫');
    assert.equal(record.reference,hostRows.find(x=>x.record_id===rid).reference);
    assert.equal(getPlantRecordRole(record),'collection');
    assert.equal(insect.hostPlants.some(x=>norm(x)===original || norm(x)===plant),false);
    assert.equal(getPlantUsage(insect,norm).collectionPlants.includes(original),true);
    assert.equal(getDetailHostNames(insect).includes(original),false);
    assert.deepEqual(ds.plantDetails[plant].collectionInsects,[species]);
    assert.equal(ds.aliasToCanonical[original],plant);
    assert.equal(ds.hostPlantsMap[plant].includes(species),false);
    assert.equal(ds.hostPlantsMap[plant].length,hosts);
    assert.equal(total[plant].includes(species),true);
    assert.equal(total[plant].length,related);
    assert.equal(pages.includes(plant),true);
    for(const [locale,prefix] of [['ja',''],['en','/en']]){
      assert.equal(decodeURI(buildPlantPath(plant,locale)),prefix+'/plant/'+plant+'/');
      assert.equal(decodeURI(buildInsectPath(insect,locale)),prefix+'/beetle/'+species+'/');
    }
  }
});
