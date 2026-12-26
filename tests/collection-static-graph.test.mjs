import {projectH8PriorRows} from '../scripts/lib/h8History.mjs';
import { beforeSakabeConsolidation } from './helpers/adult-ecology-history.mjs';
import {projectToPriorPrey11} from './helpers/nonplant-data11-successor.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import Papa from 'papaparse';
import {getFoodWebPlantRole} from '../src/utils/foodWebRelations.js';
import {normalizeHostRecord} from '../src/utils/hostRecord.js';
import {collectionMetaPlantKeys,collectionMetaRecordsForPlant,collectionPlantDetailsOnly,makeStaticCollectionInsectIndex,renderCollectionMetaSection} from '../scripts/lib/collectionMeta.mjs';

const make=(plant_name,observation_type,plant_part='葉',life_stage='成虫') =>
  normalizeHostRecord({plant_name,observation_type,plant_part,life_stage,reference:'出典&著者',notes:'同じ葉上で採集。'});
test('graph only emits feeding/flower edges on the same plant, never collection or dead leaves',()=>{
  const input=[
    make('アマシバ','採集植物','葉'),make('アマシバ','採集植物','花'),
    make('アマシバ','野外（国内）','葉'),make('アマシバ','野外（国内）','花'),
    make('アマシバ','野外（国内）','枯れ葉'),make('カワラタケ','文献','材部'),
  ];
  const edges=input.flatMap((r)=>{
    const role=getFoodWebPlantRole(r,r.name);
    return role?[{plant:r.name,role}]:[];
  });
  assert.deepEqual(edges,[{plant:'アマシバ',role:'host'},{plant:'アマシバ',role:'flower'}]);
  assert.equal(getFoodWebPlantRole({...input[1],isFlowerVisit:true},'アマシバ'),null);
  assert.equal(getFoodWebPlantRole(input[2],'カワラタケ'),null);
});
test('no food-web edge for original and source-audited collection records',()=>{
  const b=readFileSync(new URL('../normalized_data/hostplants.csv',import.meta.url),'utf8');
  const all=projectH8PriorRows(Papa.parse(b,{header:true,skipEmptyLines:true}).data,'hostplants',{strict:true});
  // Preserve the historic population and explicitly check three exact later collection successors.
  const prior=projectToPriorPrey11(beforeSakabeConsolidation(all));
  const rows=all.filter((x)=>x.observation_type==='採集植物');
  const addedPrey=rows.filter(r=>prior.find(x=>x.record_id===r.record_id).observation_type!=='採集植物');
  assert.deepEqual(addedPrey.map(r=>r.record_id).sort(),['hostplant-002982','hostplant-002983','hostplant-913230']);
  const source=JSON.parse(readFileSync(new URL('../data/source_audits/nonfeeding-roles-direct-2026-12-23.json',import.meta.url),'utf8'));
  const added=source.changes.filter(c=>c.after.observation_type==='採集植物'&&c.before.observation_type!=='採集植物');
  assert.deepEqual(added.map(c=>c.id).sort(),['host-society-journals-20261124-023','host-society-journals-20261124-024','hostplant-005325'].sort());
  for(const c of added) assert.deepEqual(all.find(r=>r.record_id===c.id),c.after,c.id);
  const sugi165=JSON.parse(readFileSync(new URL('../data/source_audits/sugi165-pupa-original-2026-12-23.json',import.meta.url),'utf8'));
  assert.equal(sugi165.id,'hostplant-906664');
  assert.equal(sugi165.after.observation_type,'採集植物');
  assert.deepEqual(all.find(r=>r.record_id===sugi165.id),sugi165.after);
  assert.deepEqual(rows.map(r=>r.record_id).sort(),['hostplant-004721','hostplant-tamamushi-10116-ryukyu-enoki','hostplant-tamamushi-21767-yachidamo','hostplant-906707',...added.map(c=>c.id),...addedPrey.map(c=>c.record_id),sugi165.id,'hostplant-912967','host-B1B7-20251121002628-0211'].sort());
  assert.equal(rows.map(normalizeHostRecord).filter(r=>getFoodWebPlantRole(r,r.name)).length,0);
});
test('static collection evidence filters by role and alias and escapes untrusted record text',()=>{
  const insects=[{id:'i',name:'虫',hostPlantsDetailed:[
    make('リュウキュウエノキ','採集植物'),make('リュウキュウエノキ','野外（国内）'),
    make('アマシバ','採集植物'),
  ]}];
  const detail={aliases:['リュウキュウエノキ'],collectionInsects:['虫']};
  const result=collectionMetaRecordsForPlant(insects[0],'クワノハエノキ',detail);
  assert.equal(result.length,1);
  assert.deepEqual(collectionMetaPlantKeys('クワノハエノキ',detail,(x)=>x),['クワノハエノキ','リュウキュウエノキ']);
  assert.deepEqual(collectionMetaPlantKeys('クワノハエノキ',{aliases:detail.aliases},(x)=>x),['クワノハエノキ']);
  assert.deepEqual(collectionPlantDetailsOnly({クワノハエノキ:detail,ヤチダモ:{profile:{}}}),
    {クワノハエノキ:{collectionInsects:['虫']}});
  assert.deepEqual(makeStaticCollectionInsectIndex(insects)(detail).map((i)=>i.id),['i']);
  assert.deepEqual(makeStaticCollectionInsectIndex([...insects,{id:'j',name:'虫'}])(detail),[]);
  const html=renderCollectionMetaSection([{
    name:'<虫>',href:'/beetle/虫/?x=1&y=2',sourceName:'元名',records:result,
  }],'en','plant');
  assert.match(html,/&lt;虫&gt;/);
  assert.match(html,/x=1&amp;y=2/);
  assert.match(html,/出典&amp;著者/);
  assert.equal(renderCollectionMetaSection([],'ja','insect'),'');
});
