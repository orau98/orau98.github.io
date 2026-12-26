import {projectPlantSpecimenRead} from './helpers/plantNonblank97History.mjs';
import {projectLaterPriorRaw, projectLaterPriorBib, projectLaterPriorBibEntry} from '../scripts/lib/laterSourceHistory.mjs';
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import Papa from 'papaparse';
import {createHash} from 'node:crypto';
import {readNext33Audit, projectNext33PriorRows, projectNext33PriorRaw, projectNext33PriorBib} from '../scripts/lib/next33History.mjs';
import {getBibliographyEntry} from '../src/utils/bibliography.js';
import {getSourceLink} from '../src/utils/sourceLinks.js';
import {normalizeHostRecord} from '../src/utils/hostRecord.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {getFoodWebPlantRole} from '../src/utils/foodWebRelations.js';
import {buildInsectDetailNotes, getInsectSeasonMonths} from '../src/utils/insectDetailNotes.js';
const read = f => fs.readFileSync(new URL('../'+f,import.meta.url));
const sha = x => createHash('sha256').update(x).digest('hex');
const canon = x => JSON.stringify(x,Object.keys(x).sort());
const parse = b => {const result=Papa.parse(b.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(result.errors,[]);return result.data;};
const audit=readNext33Audit();
test('exact next33 historical inverse restores unchanged prior bytes; all current row fields are verified',()=>{
 let actions=0,adds=0,edits=0;
 for(const [table,fixture] of Object.entries(audit.tables)){
  const latest=projectPlantSpecimenRead('normalized_data/'+table+'.csv',read('normalized_data/'+table+'.csv'));
  if(table!=='plant_profiles')assert.deepEqual(latest,read('public/'+table+'.csv'));
  const raw=projectLaterPriorRaw(latest,table,{strict:true});
  assert.equal(sha(raw),fixture.after_sha256);
  const previous=projectNext33PriorRaw(raw,table,{strict:true});
  assert.equal(sha(previous),fixture.before_sha256);
  const rows=parse(raw),old=parse(previous);
  assert.equal(rows.length,fixture.after_count);
  assert.equal(old.length,fixture.before_count);
  assert.deepEqual(projectNext33PriorRows(rows,table,{strict:true}),old);
  if(!fixture.rows.length)continue;
  const byId=new Map(rows.map(r=>[r[fixture.id_key],r]));
  for(const r of fixture.rows){
   actions++;
   assert.deepEqual(byId.get(r.id),r.after,r.id);
   assert.equal(sha(canon(r.after)),r.after_sha,r.id);
   if(r.before){edits++;assert.equal(sha(canon(r.before)),r.before_sha,r.id);}
   else {adds++;assert.ok(!old.some(x=>x[fixture.id_key]===r.id),r.id);}
  }
  assert.throws(()=>projectNext33PriorRaw(Buffer.concat([raw,Buffer.from('\n')]),table,{strict:true}));
  const first=fixture.rows[0],others=rows.filter(r=>r[fixture.id_key]!==first.id);
  for(const bad of [others,[...rows,first.after],[...others,{...first.after,reference:first.after.reference+'; unrelated'}],
    [...others,{...first.after,[table==='hostplants'?'notes':'content']:'改変'}]]) {
    assert.throws(()=>projectNext33PriorRows(bad,table,{strict:true}));
  }
 }
 assert.equal(actions,33);assert.equal(adds,7);assert.equal(edits,26);
});
test('new cited evidence retains source-page locators, nonfeeding roles and date scope',()=>{
 const f=audit.bibliography,raw=projectLaterPriorBib('src/utils/bibliographySupplement.js',read('src/utils/bibliographySupplement.js'),{strict:true});
 assert.equal(sha(raw),f.after_sha256);
 assert.equal(sha(projectNext33PriorBib('src/utils/bibliographySupplement.js',raw,{strict:true})),f.before_sha256);
 assert.throws(()=>projectNext33PriorBib('src/utils/bibliographySupplement.js',Buffer.concat([raw,Buffer.from(' ')]),{strict:true}));
 for(const e of f.additions){
  assert.deepEqual(projectLaterPriorBibEntry(getBibliographyEntry(e.key)),e,e.key);
  for(const [loc,url] of Object.entries(e.pageLinks||{}))assert.equal(getSourceLink(e.key+' '+loc),url,e.key+' '+loc);
 }
 for(const {after:r} of audit.tables.hostplants.rows){
  if(r.observation_type==='摂食未確認'){
   const record=normalizeHostRecord(r);
   assert.equal(getPlantRecordRole(record),'collection',r.record_id);
   assert.ok(!getFoodWebPlantRole(record,record.name),r.record_id);
  }
 }
 const nasu=audit.tables.hostplants.rows.find(r=>r.id==='hostplant-imura-2020-h074-nasu-flower').after;
 const flowerRecord=normalizeHostRecord(nasu);
 assert.equal(flowerRecord.isFlowerVisit,false);
 assert.equal(getPlantRecordRole(flowerRecord),'host');
 assert.equal(getPlantRecordRole(normalizeHostRecord({...nasu,notes:'花への食害を観察できなかった。吸蜜を確認した。'})),'flower');
 assert.equal(getPlantRecordRole(normalizeHostRecord({...nasu,notes:'花への激しい食害を観察されなかった。吸蜜を確認した。'})),'flower');
 for(const {after:r} of audit.tables.general_notes.rows){
  if(r.note_type==='分布'){
   const insect={generalNotes:[{...r,type:r.note_type}]};
   const d=buildInsectDetailNotes(insect);
   assert.deepEqual(d.distributionNotes,[{content:r.content,sources:[r.reference+' p. '+r.page]}]);
   assert.deepEqual(getInsectSeasonMonths(insect),[]);
  }
 }
 const winter=audit.tables.general_notes.rows.find(r=>r.id==='note-1003264').after;
 assert.match(winter.content,/2月頃/);
 assert.doesNotMatch(winter.content,/12月頃/);
});
