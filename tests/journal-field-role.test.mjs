import {readPendingEightSolo} from '../scripts/lib/pendingEightHistory.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {createHash} from 'node:crypto';
import Papa from 'papaparse';
import {readJournalFieldRole,projectJournalFieldRolePriorRaw,projectJournalFieldRolePriorRows} from '../scripts/lib/journalFieldRoleHistory.mjs';
import {journalPlan,readJournalAudit,projectJournalPriorRaw,projectJournalPriorRows} from '../scripts/lib/journalSourceHistory.mjs';
import {projectJournalSuccessorPriorRaw} from '../scripts/lib/journalSourceSuccessorHistory.mjs';
import {normalizeHostRecord} from '../src/utils/hostRecord.js';
import {getPlantRecordRole,isFlowerVisitRecord} from '../src/utils/flowerVisitPlants.js';
import {getFoodWebPlantRole} from '../src/utils/foodWebRelations.js';
import {getPlantUsage} from '../scripts/lib/plantUsage.mjs';
import {getQuizHostPlantRecords} from '../src/utils/quiz.js';
import {buildInsectStructuredData} from '../src/utils/speciesStructuredData.js';
import {buildHostPlantDataset,buildFlowerVisitPlantDataset} from '../scripts/lib/dataLiteBuilders.mjs';
import {getStaticPlantRelation,renderCollectionMetaSection} from '../scripts/lib/collectionMeta.mjs';
import {plantPageKey} from '../scripts/lib/meta/ja/plantNames.mjs';
const read=f=>readPendingEightSolo(f,fs.readFileSync(new URL('../'+f,import.meta.url)),'atlas-journal10-current-rebase');
const sha=x=>createHash('sha256').update(x).digest('hex');
const parse=x=>{const r=Papa.parse(x.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(r.errors,[]);return r.data;};
const fixture='data/source_audits/journal-field-role-review-2026-12-27.json';
const f=readJournalFieldRole(),r=f.change;
const current=read('normalized_data/hostplants.csv');
const currentRows=parse(current);
const old=projectJournalFieldRolePriorRaw(current,'hostplants');

test('exact fourth journal stage and both protected positive records, full ordered inverse',()=>{
  assert.equal(sha(current),f.afterSHA);
  assert.deepEqual(read('public/hostplants.csv'),current);
  assert.equal(sha(old),f.beforeSHA);
  assert.equal(sha(projectJournalSuccessorPriorRaw(old,'hostplants')),f.baseSHA);
  assert.deepEqual(projectJournalFieldRolePriorRows(currentRows,'hostplants'),parse(old));
  assert.deepEqual(projectJournalPriorRows(currentRows,'hostplants',{strict:true}),parse(projectJournalPriorRaw(current,'hostplants',{strict:true})));
  assert.equal(sha(projectJournalPriorRaw(current,'hostplants',{strict:true})),readJournalAudit().tables.hostplants.before_sha256);
  const previous=parse(old);
  assert.deepEqual(currentRows[r.index],r.after);
  assert.deepEqual(previous[r.index],r.before);
  for(const [i,row] of currentRows.entries())assert.deepEqual(row,i===r.index?r.after:previous[i]);
  for(const p of f.protectedRows)assert.deepEqual(currentRows[p.index],p.row);
  const a=readJournalAudit(),source=a.sources.find(s=>s.entry.key===f.source.key);
  assert.equal(source.pdf_sha256,f.source.sha256);assert.equal(source.pdf_url,f.source.pdfURL);
  const original=a.tables.hostplants.rows.find(x=>x.id===r.before.record_id);
  assert.deepEqual(original.after,r.before);assert.equal(original.printed_page,f.source.printedPage);assert.deepEqual(original.pdf_pages,f.source.pdfPages);
  assert.throws(()=>projectJournalFieldRolePriorRaw(Buffer.concat([current,Buffer.from('\n')]),'hostplants'),/Unexpected journal field role raw/);
  assert.throws(()=>projectJournalFieldRolePriorRows(currentRows.slice(1),'hostplants'),/Unexpected journal field role rows/);
  assert.throws(()=>projectJournalFieldRolePriorRows(currentRows.map((row,i)=>i===f.protectedRows[0].index?{...row,notes:'改変'}:row),'hostplants'),/Unexpected journal field role rows/);
});

test('role scope: field claim is unconfirmed, captive and legacy independently retain positive host',()=>{
  const record=normalizeHostRecord(r.after);
  assert.equal(getPlantRecordRole(record),'collection');
  assert.equal(getFoodWebPlantRole(record),null);
  assert.equal(isFlowerVisitRecord(record),false);
  const positives=f.protectedRows.map(p=>normalizeHostRecord(p.row));
  for(const p of positives){assert.equal(getPlantRecordRole(p),'host');assert.equal(getFoodWebPlantRole(p),'host');}
  for(const other of [[],[positives[0]],[positives[1]],positives]){
    const hasHost=other.length>0;
    const insect={id:'species-20278',name:'スギタニルリシジミ',type:'butterfly',scientificName:'Celastrina sugitanii',
      hostPlants:['トチノキ'],hostPlantsDetailed:[record,...other]};
    const usage=getPlantUsage(insect);
    assert.deepEqual(usage.hostPlants,hasHost?['トチノキ']:[]);
    assert.deepEqual(usage.collectionPlants,['トチノキ']);
    assert.deepEqual(usage.flowerPlants,[]);
    assert.equal(getQuizHostPlantRecords(insect).some(p=>p.name==='トチノキ'),hasHost);
    assert.equal((buildInsectStructuredData(insect).hasEcologicalInteraction??[]).length,hasHost?1:0);
    const ds=buildHostPlantDataset([insect]);
    assert.deepEqual(ds.hostPlantsMap['トチノキ']??[],hasHost?[insect.name]:[]);
    assert.deepEqual(ds.plantDetails['トチノキ'].collectionInsects,[insect.name]);
    assert.deepEqual(buildFlowerVisitPlantDataset([insect]),{});
    const relation=getStaticPlantRelation(insect,'トチノキ',ds.plantDetails['トチノキ'],plantPageKey);
    assert.equal(relation.isUse,hasHost);
    const item={name:insect.name,href:'/test/',sourceName:'トチノキ',records:[record]};
    const ja=renderCollectionMetaSection([item],'ja','plant');
    const en=renderCollectionMetaSection([item],'en','plant');
    assert.match(ja,/摂食未確認/);assert.match(en,/Feeding unconfirmed/i);
    assert.match(ja,/花とともに落下したかは未確認/);
  }
});

test('exact fourth stage replay rejects partial mirrors, protected rows and audit mutations',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'journal-field-role-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const put=(file,bytes)=>{const dst=path.join(root,file);fs.mkdirSync(path.dirname(dst),{recursive:true});fs.writeFileSync(dst,bytes);};
  for(const p of [...Object.keys(f.protected),fixture,'data/source_audits/journal-source-rereview-2026-12-27.json',
    'data/source_audits/journal-source-additions-2026-12-27.json','data/source_audits/journal-observation-review-2026-12-27.json'])put(p,read(p));
  const mirrors=['normalized_data/hostplants.csv','public/hostplants.csv'];
  for(const p of mirrors)put(p,old);
  for(const p of journalPlan(root)){assert.deepEqual(p.before,old);assert.deepEqual(p.after,current);}
  for(const p of mirrors)put(p,current);
  assert.ok(journalPlan(root).every(p=>p.before.equals(p.after)));
  put(mirrors[0],old);assert.throws(()=>journalPlan(root),/Mixed journal field role mirrors/);
  put(mirrors[0],current);
  put(mirrors[0],Buffer.concat([current,Buffer.from('\n')]));assert.throws(()=>journalPlan(root),/Unexpected journal field role raw/);
  put(mirrors[0],current);
  put('normalized_data/general_notes.csv',Buffer.concat([read('normalized_data/general_notes.csv'),Buffer.from('\n')]));
  assert.throws(()=>journalPlan(root),/protected file/);
  put('normalized_data/general_notes.csv',read('normalized_data/general_notes.csv'));
  put(fixture,Buffer.concat([read(fixture),Buffer.from(' ')]));assert.throws(()=>journalPlan(root),/field role digest/);
});
