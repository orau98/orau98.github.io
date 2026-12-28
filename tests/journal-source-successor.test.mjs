import {readPendingEightSolo} from '../scripts/lib/pendingEightHistory.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {createHash} from 'node:crypto';
import Papa from 'papaparse';
import {journalPlan,readJournalAudit,projectJournalPriorRaw,projectJournalPriorRows} from '../scripts/lib/journalSourceHistory.mjs';
import {projectJournalFieldRolePriorRaw} from '../scripts/lib/journalFieldRoleHistory.mjs';
import {readJournalSuccessor,projectJournalSuccessorPriorRaw,projectJournalSuccessorPriorRows} from '../scripts/lib/journalSourceSuccessorHistory.mjs';
import {normalizeHostRecord} from '../src/utils/hostRecord.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {getFoodWebPlantRole} from '../src/utils/foodWebRelations.js';
const read = f=>{
  const bytes=readPendingEightSolo(f,fs.readFileSync(new URL('../'+f,import.meta.url)),'atlas-journal10-current-rebase');
  return /^(?:normalized_data|public)\/hostplants\.csv$/.test(f)?projectJournalFieldRolePriorRaw(bytes,'hostplants'):bytes;
};
const sha=x=>createHash('sha256').update(x).digest('hex');
const parse=x=>{const r=Papa.parse(x.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(r.errors,[]);return r.data;};
const fixture='data/source_audits/journal-source-rereview-2026-12-27.json';
const legacy=['data/source_audits/journal-source-additions-2026-12-27.json','data/source_audits/journal-observation-review-2026-12-27.json'];
const current=readJournalSuccessor();
const audit=readJournalAudit();

test('third journal stage changes exact nine records only, preserving cited source, owner and role',()=>{
  assert.equal(current.parentCommit,'58fd8aebf7667ebc96e7ae668588d0b3495a827c');
  for(const [table,t] of Object.entries(current.tables)){
    const raw=read('normalized_data/'+table+'.csv');
    assert.equal(sha(raw),t.afterSHA);
    assert.deepEqual(read('public/'+table+'.csv'),raw);
    const prior=projectJournalSuccessorPriorRaw(raw,table);
    assert.equal(sha(prior),t.beforeSHA);
    assert.equal(sha(prior),audit.tables[table].after_sha256);
    const rows=parse(raw),old=parse(prior);
    assert.deepEqual(projectJournalSuccessorPriorRows(rows,table),old);
    assert.deepEqual(projectJournalPriorRows(rows,table,{strict:true}),parse(projectJournalPriorRaw(raw,table,{strict:true})));
    assert.equal(sha(projectJournalPriorRaw(raw,table,{strict:true})),audit.tables[table].before_sha256);
    const byIndex=new Map(t.changes.map(r=>[r.index,r]));
    for(const [i,r] of rows.entries()) assert.deepEqual(r,byIndex.get(i)?.after??old[i]);
    for(const c of t.changes){
      assert.deepEqual(old[c.index],c.before);assert.deepEqual(rows[c.index],c.after);
      const entry=audit.tables[table].rows.find(r=>r.id===c.id);
      assert.deepEqual(entry.after,c.before);
      assert.equal(entry.source_key,c.sourceKey);
      assert.equal(entry.printed_page,c.printedPage);
      const source=audit.sources.find(s=>s.entry.key===c.sourceKey);
      assert.equal(source.pdf_sha256,c.sourceSHA);
      assert.equal(source.pdf_url,c.sourceURL);
      assert.equal(c.after.insect_id,c.before.insect_id);
      if(table==='hostplants'){
        assert.equal(getPlantRecordRole(c.after),getPlantRecordRole(c.before));
        assert.equal(getFoodWebPlantRole(normalizeHostRecord(c.after)),getFoodWebPlantRole(normalizeHostRecord(c.before)));
      }
    }
    assert.throws(()=>projectJournalSuccessorPriorRaw(Buffer.concat([raw,Buffer.from('\n')]),table),/Unexpected journal successor raw/);
    const mutation=rows.map((r,i)=>i===0?{...r,record_id:'foreign-id'}:r);
    assert.throws(()=>projectJournalSuccessorPriorRows(mutation,table),/Unexpected journal successor rows/);
    const oneRollback=rows.map((r,i)=>i===t.changes[0].index?t.changes[0].before:r);
    assert.throws(()=>projectJournalSuccessorPriorRows(oneRollback,table),/Unexpected journal successor rows/);
    assert.throws(()=>projectJournalSuccessorPriorRows(rows.slice(1),table),/Unexpected journal successor rows/);
  }
  for(const [f,h] of Object.entries(current.protected))assert.equal(sha(read(f)),h);
});

test('whole third-stage replay rejects mixed mirrors, table rollback, and extra mutations',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'journal-rereview-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const put=(f,b)=>{const target=path.join(root,f);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,b);};
  for(const f of [...legacy,fixture,...Object.keys(current.protected)])put(f,read(f));
  const files=[];
  for(const table of Object.keys(current.tables)){
    for(const dir of ['normalized_data','public']){
      const f=dir+'/'+table+'.csv',after=read(f),before=projectJournalSuccessorPriorRaw(after,table);
      files.push({f,before,after});put(f,before);
    }
  }
  const plan=journalPlan(root,{target:'journal9'});
  assert.equal(plan.length,4);
  for(const {file,before,after} of plan){
    const wanted=files.find(f=>f.f===file);
    assert.deepEqual(before,wanted.before);assert.deepEqual(after,wanted.after);
  }
  for(const x of files)put(x.f,x.after);
  assert.ok(journalPlan(root,{target:'journal9'}).every(x=>x.before.equals(x.after)));
  put(files[0].f,files[0].before);
  assert.throws(()=>journalPlan(root,{target:'journal9'}),/Mixed journal successor cohort/);
  put(files[0].f,files[0].after);
  const tmeta=current.tables.hostplants;
  const single=read('normalized_data/hostplants.csv').toString('utf8').replace(tmeta.changes[0].afterLine,tmeta.changes[0].beforeLine);
  put('normalized_data/hostplants.csv',single);
  assert.throws(()=>journalPlan(root,{target:'journal9'}),/Unexpected journal successor input/);
  put('normalized_data/hostplants.csv',read('normalized_data/hostplants.csv'));
  put('normalized_data/insects.csv',Buffer.concat([read('normalized_data/insects.csv'),Buffer.from('\n')]));
  assert.throws(()=>journalPlan(root,{target:'journal9'}),/protected file/);
  put('normalized_data/insects.csv',read('normalized_data/insects.csv'));
  put(fixture,Buffer.concat([read(fixture),Buffer.from(' ')]));
  assert.throws(()=>journalPlan(root,{target:'journal9'}),/successor audit digest/);
  fs.unlinkSync(path.join(root,fixture));
  assert.throws(()=>journalPlan(root,{target:'journal9'}),/ENOENT/);
});
