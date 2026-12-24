import {projectJhj40Predecessor} from './helpers/jhj40-successor.mjs';
import {projectOldButterflyFlowerRole} from '../scripts/lib/butterflyFlowerBiologyHistory.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import Papa from 'papaparse';
import { getBibliographyEntry } from '../src/utils/bibliography.js';
import { getCompactReferenceMeta, getSourceLink } from '../src/utils/sourceLinks.js';
import { normalizeHostRecord } from '../src/utils/hostRecord.js';
import { getPlantRecordRole } from '../src/utils/flowerVisitPlants.js';
import { getHostPlantNoteCleanup, getPublicHostPlantEvidenceNotes } from '../src/utils/publicHostPlantNotes.js';
import { buildHostPlantDataset, buildFlowerVisitPlantDataset } from '../scripts/lib/dataLiteBuilders.mjs';
import { mergePlantEntries } from '../src/utils/plantListMerge.js';

const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const csv=p=>Papa.parse(read(p),{header:true,skipEmptyLines:true}).data;
const candidates=[
  {
    "before": {
      "record_id": "hostplant-006109",
      "insect_id": "species-20339",
      "plant_name": "コスミレ",
      "plant_family": "スミレ科",
      "observation_type": "",
      "plant_part": "",
      "life_stage": "幼虫",
      "reference": "日本産蝶類標準図鑑",
      "notes": ""
    },
    "after": {
      "record_id": "hostplant-006109",
      "insect_id": "species-20339",
      "plant_name": "コスミレ",
      "plant_family": "スミレ科",
      "observation_type": "飼育",
      "plant_part": "",
      "life_stage": "幼虫",
      "reference": "目黒区 (2020) 目黒区の蝶と蛾 p. 20",
      "notes": "2006年4月2日、東京都目黒区中目黒で枯れたクロマツの伐根時に現れた終齢幼虫1頭を自生のコスミレの鉢に移したところ摂食し、2日後に蛹化、その後雌成虫が羽化した / 摂食部位の記載なし"
    },
    "bibliography": {
      "key": "meguro-butterflies-moths-2020-third-print",
      "type": "report",
      "title": "目黒区の蝶と蛾",
      "subtitle": "めぐろグリーンデータブック2015（2020年3月第三刷）",
      "authors": [
        "目黒区"
      ],
      "year": "2020",
      "publisher": "目黒区",
      "pages": "32p",
      "references": [
        "目黒区 (2020) 目黒区の蝶と蛾"
      ],
      "url": "https://www.city.meguro.tokyo.jp/midori/kurashi/kankyou/ikimono_daicho.html",
      "pageLinks": {
        "p. 20": "https://www.city.meguro.tokyo.jp/documents/2020/choutoga3.pdf#page=8"
      }
    }
  },
  {
    "before": {
      "record_id": "hostplant-006285",
      "insect_id": "species-20407",
      "plant_name": "カエデドコロ",
      "plant_family": "ヤマノイモ科",
      "observation_type": "",
      "plant_part": "",
      "life_stage": "幼虫",
      "reference": "日本産蝶類標準図鑑",
      "notes": ""
    },
    "after": {
      "record_id": "hostplant-006285",
      "insect_id": "species-20407",
      "plant_name": "カエデドコロ",
      "plant_family": "ヤマノイモ科",
      "observation_type": "文献",
      "plant_part": "",
      "life_stage": "幼虫",
      "reference": "広畑政巳・近藤伸一 (2001) p. 9",
      "notes": "1984年7月22日、兵庫県相生市小河で幼虫を確認（広畑政巳） / 原著は食餌植物として報告しているが、摂食・採集方法・植物部位の記載なし"
    },
    "bibliography": {
      "key": "hirohata-kondo-2001-hyogo-butterfly-foodplants",
      "type": "article",
      "title": "兵庫県の蝶観察記録－食餌植物－",
      "authors": [
        "広畑政巳",
        "近藤伸一"
      ],
      "year": "2001",
      "journal": "きべりはむし",
      "volume": "29",
      "issue": "1",
      "pages": "5–9",
      "references": [
        "広畑政巳・近藤伸一 (2001)"
      ],
      "url": "https://www.konchukan.net/pdf/kiberihamushi/Vol29_1/kiberihamushi_29_1_5-9.pdf",
      "pageLinks": {
        "p. 9": "https://www.konchukan.net/pdf/kiberihamushi/Vol29_1/kiberihamushi_29_1.pdf#page=10"
      }
    }
  }
];
const rows=csv('normalized_data/hostplants.csv');
const source='日本産蝶類標準図鑑';
const previous=rows.map(r=>candidates.find(q=>q.after.record_id===r.record_id)?.before||r);

test('two externally supported butterfly records retain exact identity and evidence limitations',()=>{
  assert.equal(read('normalized_data/hostplants.csv'),read('public/hostplants.csv'));
  assert.equal(rows.length,new Set(rows.map(r=>r.record_id)).size);
  assert.equal(previous.length,rows.length);
  assert.equal(rows.filter((r,i)=>JSON.stringify(r)!==JSON.stringify(previous[i])).length,2);
  assert.equal(previous.filter(r=>r.reference===source).length-rows.filter(r=>r.reference===source).length,2);
  for(const {after,before,bibliography} of candidates){
    assert.deepEqual(rows.filter(r=>r.record_id===after.record_id),[after]);
    assert.deepEqual(rows.filter(r=>r.insect_id===after.insect_id&&r.plant_name===after.plant_name),[after]);
    for(const k of ['record_id','insect_id','plant_name','plant_family','life_stage','plant_part']) assert.equal(after[k],before[k]);
    assert.equal(after.plant_part,'');
    assert.equal(after.life_stage,'幼虫');
    assert.equal(getPlantRecordRole(normalizeHostRecord(after)),'host');
    assert.equal(getHostPlantNoteCleanup(after.notes).note,after.notes);
    assert.equal(getPublicHostPlantEvidenceNotes([{notes:after.notes,name:after.plant_name}]).join(' / '),after.notes);
    const entry=getBibliographyEntry(bibliography.references[0]);
    assert.deepEqual(entry,bibliography);
    const location=Object.keys(bibliography.pageLinks)[0];
    const meta=getCompactReferenceMeta(after.reference);
    assert.equal(meta.key,bibliography.key+' '+location);
    assert.equal(meta.location,location);
    assert.equal(meta.link,bibliography.pageLinks[location]);
    assert.equal(getSourceLink(after.reference),meta.link);
  }
  assert.equal(candidates[0].after.observation_type,'飼育');
  assert.match(candidates[0].after.notes,/摂食.*蛹化.*羽化/);
  assert.match(candidates[0].after.notes,/摂食部位の記載なし/);
  assert.equal(candidates[1].after.observation_type,'文献');
  assert.match(candidates[1].after.notes,/幼虫を確認/);
  assert.match(candidates[1].after.notes,/摂食・採集方法・植物部位の記載なし/);
});

test('July butterfly ledger and PR208 exact successor records do not overlap the two source changes',()=>{
  const old=JSON.parse(read('data/source_audits/japanese-butterfly-guide-integrity-actions-2026-07-12.json'));
  const successor=JSON.parse(read('data/source_audits/butterfly-and-flower-source-additions-2026-12-23.json'));
  const ids=new Set(candidates.map(q=>q.after.record_id));
  assert.ok(!old.host_actions.some(a=>ids.has(a.before?.record_id)||ids.has(a.after?.record_id)));
  const protectedRows=[
    ...successor.butterfly_source_records.map(r=>r.record),
    ...successor.flower_source_records.map(r=>r.after),
    ...successor.flower_source_records.flatMap(r=>r.existing_same_pair_other_roles_preserve),
    ...successor.prohibited.map(r=>r.existing_exact_subspecies_row),
  ];
  const current=new Map(rows.map(r=>[r.record_id,r]));
  for(const r of protectedRows){
    assert.ok(!ids.has(r.record_id));
    assert.deepEqual(projectOldButterflyFlowerRole(projectJhj40Predecessor(current.get(r.record_id))),r);
  }
  assert.equal(successor.butterfly_source_records.length,90);
  assert.equal(successor.flower_source_records.length,46);
});

function makeDataset(records) {
  const insects=csv('normalized_data/insects.csv');
  const profiles=csv('normalized_data/plant_profiles.csv');
  const ylist=JSON.parse(read('normalized_data/ylist-lite.json'));
  const byID=new Map();
  for(const row of records){
    if(!byID.has(row.insect_id))byID.set(row.insect_id,[]);
    byID.get(row.insect_id).push({
      recordId:row.record_id,name:row.plant_name,family:row.plant_family,
      lifeStage:row.life_stage,plantPart:row.plant_part,observationType:row.observation_type,
      reference:row.reference,notes:row.notes,
    });
  }
  const projected=insects.map(i=>({name:i.japanese_name,hostPlantsDetailed:byID.get(i.insect_id)||[]}));
  const d=buildHostPlantDataset(projected,ylist,profiles);
  const f=buildFlowerVisitPlantDataset(projected,d.resolvedYList);
  const merged=mergePlantEntries({plantDetails:d.plantDetails,hostPlants:d.hostPlantsMap,flowerVisitPlants:f,deadLeafPlants:d.deadLeafPlants});
  return {host:d.hostPlantsMap,dead:d.deadLeafPlants,flowers:f,details:d.plantDetails,aliases:d.aliasToCanonical,merged};
}

test('all host reverse maps, profiles, and adult flower maps remain identical to the preimage',()=>{
  assert.deepEqual(makeDataset(rows),makeDataset(previous));
});
