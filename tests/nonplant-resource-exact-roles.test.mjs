import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Papa from 'papaparse';
import { NON_PLANT_RESOURCE_NAMES, RECLASSIFIED_NON_PLANT_RESOURCE_NAMES, hasReclassifiedNonPlantEvidence, resourceOnlyHeading } from '../src/utils/hostResource.js';
import { normalizeHostRecord } from '../src/utils/hostRecord.js';
import { getPlantRecordRole } from '../src/utils/flowerVisitPlants.js';
import { buildHostPlantDataset, buildFlowerVisitPlantDataset, collectPlantPageNames } from '../scripts/lib/dataLiteBuilders.mjs';
import { getPlantUsage, getSubstrateLabels } from '../scripts/lib/plantUsage.mjs';
const names = [
  "粉状地衣類",
  "地衣類",
  "ツリガネタケ",
  "ヒトクチタケ",
  "サルノコシカケ類",
  "オオミダレアミタケ",
  "マンネンタケ",
  "シイタケ",
  "ツツハナバチの集めた花粉団子",
  "アリ類幼虫",
  "羊毛と毛皮",
  "羊毛と毛皮の加工品",
  "羽毛や鳥のペレット",
  "哺乳類の毛や鳥類の羽毛",
  "鰹節",
  "フクロウのペリット",
  "動物",
  "猛禽類のペリット",
  "鳥の羽",
  "ペレット",
  "昆虫",
  "カビ",
  "倒木のカビ",
  "葉状地衣",
  "イボタコスガ",
  "エノキタケ",
  "シハイタケ",
  "ニクウスバタケ",
  "カワウソタケ",
  "エブリコ",
  "エビタケ",
  "ミイロアミタケ",
  "貯蔵穀物",
  "哺乳類の毛や鳥類の羽毛の加工品",
  "ヒグラシ",
  "アブラゼミ",
  "ミンミンゼミ",
  "ツクツクボウシ",
  "ヒメハルゼミ",
  "ニイニイゼミ"
];
const expected = [
  "host-literature2-20261201-068",
  "host-literature2-20261201-069",
  "host-literature2-20261201-070",
  "host-literature2-20261201-071",
  "host-literature2-20261201-072",
  "host-literature2-20261201-073",
  "host-literature2-20261201-074",
  "host-literature2-20261201-075",
  "host-literature2-20261201-076",
  "host-literature2-20261201-077",
  "host-literature2-20261201-078",
  "host-literature2-20261201-079",
  "host-literature2-20261201-080",
  "host-literature2-20261201-082",
  "hostplant-000201",
  "hostplant-000202",
  "hostplant-000203",
  "hostplant-000204",
  "hostplant-000205",
  "hostplant-000206",
  "hostplant-000207",
  "hostplant-000208",
  "hostplant-000209",
  "hostplant-000210",
  "hostplant-000211",
  "hostplant-000212",
  "hostplant-000213",
  "hostplant-000214",
  "hostplant-000215",
  "hostplant-000216",
  "hostplant-000217",
  "hostplant-000220",
  "hostplant-000224",
  "hostplant-000225",
  "hostplant-000226",
  "hostplant-000227",
  "hostplant-000228",
  "hostplant-000229",
  "hostplant-000230",
  "hostplant-000241",
  "hostplant-000246",
  "hostplant-000248",
  "hostplant-000250",
  "hostplant-000251",
  "hostplant-000253",
  "hostplant-000254",
  "hostplant-000257",
  "hostplant-000259",
  "hostplant-000285",
  "hostplant-000286",
  "hostplant-000289",
  "hostplant-000290",
  "hostplant-000291",
  "hostplant-000293",
  "hostplant-000295",
  "hostplant-000296",
  "hostplant-000297",
  "hostplant-000298",
  "hostplant-000310",
  "hostplant-000315",
  "hostplant-002724",
  "hostplant-002725",
  "hostplant-002726",
  "hostplant-002727",
  "hostplant-002728",
  "hostplant-002729",
  "hostplant-002730",
  "hostplant-002732",
  "hostplant-002733",
  "hostplant-002735",
  "hostplant-002741",
  "hostplant-002743",
  "hostplant-002744",
  "hostplant-002745",
  "hostplant-002746",
  "hostplant-002747",
  "hostplant-002752",
  "hostplant-002753",
  "hostplant-002755",
  "hostplant-002757",
  "hostplant-002759",
  "hostplant-002760",
  "hostplant-002972",
  "hostplant-002985",
  "hostplant-003882",
  "hostplant-003884",
  "hostplant-003887",
  "hostplant-901138",
  "hostplant-901140",
  "hostplant-901141",
  "hostplant-901143",
  "hostplant-901145",
  "hostplant-901148",
  "hostplant-901237",
  "hostplant-901240",
  "hostplant-901241",
  "hostplant-901242",
  "hostplant-901246",
  "hostplant-901247",
  "hostplant-901248",
  "hostplant-901249",
  "hostplant-901250",
  "hostplant-901251",
  "hostplant-901291",
  "hostplant-901822",
  "hostplant-908161",
  "hostplant-908162",
  "hostplant-908163",
  "hostplant-908164",
  "hostplant-908165",
  "hostplant-908166",
  // hostplant-907877 はイボタコスガ自身の和名の誤登録（標準図鑑Ⅲ 161頁）。
  "hostplant-912599",
  "hostplant-912600"
];
const read=(p)=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const rows=Papa.parse(read('normalized_data/hostplants.csv'),{header:true,skipEmptyLines:true}).data;

test('セミや食餌だけが記載された昆虫では食草と誤表示しない', () => {
  const expectedTitles = new Map([
    ['species-1501', ['寄主昆虫', 'Insect hosts']],
    ['species-0252', ['食餌', 'Food']],
    ['species-0269', ['食餌', 'Food']],
    ['species-0931', ['食餌', 'Food']],
  ]);
  for (const [id, [ja, en]] of expectedTitles) {
    const records = rows.filter(row => row.insect_id === id);
    assert.equal(resourceOnlyHeading(records), ja, id);
    assert.equal(resourceOnlyHeading(records.map(row => normalizeHostRecord(row)), true), en, id);
    assert.equal(resourceOnlyHeading([...records, { name: 'アカガシ' }]), '', id);
  }
  assert.equal(resourceOnlyHeading([]), '');
  const cicadas = rows.filter(row => row.insect_id === 'species-1501');
  assert.deepEqual(cicadas.map(row => row.plant_name).sort(),
    ['ヒグラシ','アブラゼミ','ミンミンゼミ','ツクツクボウシ','ヒメハルゼミ','ニイニイゼミ'].sort());
});
// Role classification also reads the exact-name Set; snapshot roles while the
// corresponding Set state is still active. Comparing after restoring the Set
// otherwise classifies both the historical and current record as nonplant.
const roleSnapshot=()=>rows.map(row=>{const record=normalizeHostRecord(row);return {record,role:getPlantRecordRole(record)};});
const grouped = (data, id)=>({hostPlantsDetailed:data.filter((r,i)=>rows[i].insect_id===id).map(r=>r.record)});
test('only verified exact resource names leave host classification; full-data role and evidence guard',()=>{
  assert.equal(read('normalized_data/hostplants.csv'),read('public/hostplants.csv'));
  assert.equal(rows.length,new Set(rows.map(r=>r.record_id)).size);
  assert.deepEqual([...RECLASSIFIED_NON_PLANT_RESOURCE_NAMES],names);
  for(const name of names) assert(NON_PLANT_RESOURCE_NAMES.has(name),name);
  const after=roleSnapshot();
  let before;
  try { for(const name of names) NON_PLANT_RESOURCE_NAMES.delete(name); before=roleSnapshot(); }
  finally { for(const name of names) NON_PLANT_RESOURCE_NAMES.add(name); }
  const changed=[];
  const rolePairs = new Map();
  rows.forEach((row,i)=>{
    const {record:a,role:x}=before[i], {record:b,role:y}=after[i];
    const transition = x+'→'+y;
    rolePairs.set(transition, (rolePairs.get(transition)||0)+1);
    const {resourceType:oldRes,...oldRecord}=a;
    const {resourceType:newRes,...newRecord}=b;
    assert.deepEqual(oldRecord,newRecord,row.record_id);
    if(x!==y){
      assert.equal(x,'host',row.record_id);
      assert.equal(y,'other',row.record_id);
      assert.equal(oldRes,'plant',row.record_id);
      assert.equal(newRes,'substrate',row.record_id);
      changed.push(row.record_id);
      const info=grouped(after,row.insect_id);
      assert(getSubstrateLabels(info).some(label=>label===b.name||label.startsWith(b.name+'（')),row.record_id);
      assert(!getPlantUsage(info).hostPlants.includes(b.name),row.record_id);
    }else assert.deepEqual(a,b,row.record_id);
  });
  assert.ok(!rows.some(r => r.record_id === 'hostplant-907877'));
  assert.deepEqual(changed.sort(),expected);
  assert.equal(rolePairs.get('host→other'), expected.length);
  assert.equal([...rolePairs].filter(([key])=>{const [a,b]=key.split('→');return a===b;}).reduce((sum,[,n])=>sum+n,0), rows.length-expected.length);
  for(const [id,name] of [['species-4737','苔類'],['species-2031','蘚苔類']]) {
    assert(getPlantUsage(grouped(after,id)).hostPlants.includes(name),name);
  }
  for(const stable of ['hostplant-000221','hostplant-000226','hostplant-000150']) {
    const i=rows.findIndex(r=>r.record_id===stable); assert(i>=0,stable);
    if(!expected.includes(stable)) assert.deepEqual(before[i],after[i],stable);
  }
  for(const id of ['hostplant-000288','hostplant-000267']){
    const i=rows.findIndex(r=>r.record_id===id);
    assert(i>=0,id);assert.deepEqual(before[i],after[i],id);
  }
  const ibota = grouped(after, 'species-0638');
  assert.deepEqual(getSubstrateLabels(ibota), []);
  assert.deepEqual(getPlantUsage(ibota).hostPlants, ['ミヤマイボタ']);
  for(const [id,nonplant,living] of [['species-4737','地衣類','苔類'],['species-0255','ヒトクチタケ',null],['species-0236','エビタケ',null],['species-0268','鰹節',null]]){
    const info=grouped(after,id);
    assert(getSubstrateLabels(info).some(s=>s===nonplant||s.startsWith(nonplant+'（')),id);
    assert(!getPlantUsage(info).hostPlants.includes(nonplant),id);
    if(living)assert(getPlantUsage(info).hostPlants.includes(living),id);
  }
});

test('nonplants cannot create reverse plant pages; related insect resource facts survive',()=>{
  const insects=Papa.parse(read('normalized_data/insects.csv'),{header:true,skipEmptyLines:true}).data;
  const profiles=Papa.parse(read('normalized_data/plant_profiles.csv'),{header:true,skipEmptyLines:true}).data;
  const ylist=JSON.parse(read('normalized_data/ylist-lite.json'));
  const map=new Map();
  for(const row of rows){
    const items=map.get(row.insect_id)||[];
    items.push(normalizeHostRecord(row));map.set(row.insect_id,items);
  }
  const data=insects.map(i=>({id:i.insect_id,name:i.japanese_name||i.scientific_name,hostPlantsDetailed:map.get(i.insect_id)||[]}));
  assert.equal(data.reduce((n,i)=>n+i.hostPlantsDetailed.length,0),rows.length);
  const ds=buildHostPlantDataset(data,ylist,profiles);
  const pages=collectPlantPageNames(ds.hostPlantsMap,ds.plantDetails);
  for(const name of names){
    assert(!Object.hasOwn(ds.hostPlantsMap,name),name);
    assert(!pages.includes(name),name);
    assert(!profiles.some(r=>r.plant_name===name),name);
    assert(!Object.hasOwn(ylist.plants,name),name);
    assert(!Object.hasOwn(ylist.aliasToCanonical,name),name);
  }
  assert(ds.hostPlantsMap['苔類']?.length>0);
  assert(ds.hostPlantsMap['蘚苔類']?.length>0);
  assert(ds.hostPlantsMap['クヌギ']?.length>0);
  const flowers=buildFlowerVisitPlantDataset(data,ylist);
  assert(flowers['コスモス']?.includes('アカスジシロコケガ'));
  const insect=data.find(i=>i.name==='アカスジシロコケガ');
  assert(insect);
  assert(getSubstrateLabels(insect).some(s=>s.startsWith('地衣類')));
  assert(!getPlantUsage(insect).hostPlants.includes('地衣類'));
  assert(insect.hostPlantsDetailed.some(r=>r.name==='地衣類'&&r.reference==='日本産蛾類標準図鑑2'));
});

test('only exact reclassified source-backed resources preserve preexisting English species index evidence',()=>{
 const targets=new Set(expected);
 const positiveIds=new Set(rows.filter(r=>targets.has(r.record_id)).map(r=>r.insect_id));
 const byInsect=new Map();
 for(const row of rows){
  const record=normalizeHostRecord(row);
  assert.equal(hasReclassifiedNonPlantEvidence([record]),targets.has(row.record_id),row.record_id);
  const records=byInsect.get(row.insect_id)||[];
  records.push(record);byInsect.set(row.insect_id,records);
 }
 assert.deepEqual(new Set([...byInsect].filter(([,records])=>hasReclassifiedNonPlantEvidence(records)).map(([id])=>id)),positiveIds);
 const resource={name:'地衣類',resourceType:'substrate',reference:'日本産蛾類標準図鑑2'};
 assert(hasReclassifiedNonPlantEvidence([resource]));
 for(const bad of [{...resource,reference:''},{...resource,resourceType:'plant'},{...resource,name:'地衣類以外'},{...resource,name:'苔類'},{...resource,name:'枯れ木'},{...resource,name:'魚粉'}])assert(!hasReclassifiedNonPlantEvidence([bad]));
 assert(!hasReclassifiedNonPlantEvidence());
});
