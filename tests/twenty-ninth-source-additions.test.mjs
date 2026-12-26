import {projectN12PriorRaw,projectN12PriorBib,projectN12PriorBibEntry} from '../scripts/lib/n12History.mjs';
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import Papa from 'papaparse';
import {readNH29Audit,projectNH29PriorRaw,projectNH29PriorRows,projectNH29PriorBib,projectNH29PriorBibEntry} from '../scripts/lib/nh29History.mjs';
import {getBibliographyEntry} from '../src/utils/bibliography.js';
import {getSourceLink} from '../src/utils/sourceLinks.js';
import {buildInsectDetailNotes,getInsectSeasonMonths} from '../src/utils/insectDetailNotes.js';
import {normalizeHostRecord} from '../src/utils/hostRecord.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url));
const sha=x=>createHash('sha256').update(x).digest('hex');
const rowHash=r=>sha(JSON.stringify(Object.fromEntries(Object.keys(r).sort().map(k=>[k,r[k]]))));
const parse=b=>{const p=Papa.parse(b.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const audit=readNH29Audit();
test('29 exact original-source additions preserve old rows, IDs, mirrors and new plant key table',()=>{
 let count=0;
 for(const [table,f] of Object.entries(audit.tables)){
  const live=read('normalized_data/'+table+'.csv');
  if(table!=='plant_profiles')assert.deepEqual(live,read('public/'+table+'.csv'));
  const raw=projectN12PriorRaw(live,table,{strict:true});
  assert.equal(sha(raw),f.after_sha256,table);
  const master=projectNH29PriorRaw(raw,table,{strict:true});
  assert.equal(sha(master),f.before_sha256,table);
  const curr=parse(raw),old=parse(master);
  assert.equal(curr.length,f.after_count);assert.equal(old.length,f.before_count);
  assert.deepEqual(curr.slice(0,old.length),old);
  assert.deepEqual(projectNH29PriorRows(curr,table,{strict:true}),old);
  assert.deepEqual(projectNH29PriorRows(old,table,{strict:true}),old);
  assert.deepEqual(projectNH29PriorRaw(master,table,{strict:true}),master);
  assert.equal(new Set(curr.map(r=>r[f.id_key])).size,curr.length);
  for(const r of f.rows){
   count++;assert.deepEqual(curr[r.after_index-1],r.after);assert.equal(rowHash(r.after),r.after_sha);
   assert(!old.some(x=>x[f.id_key]===r.id));assert.equal(r.before,null);
   assert.throws(()=>projectNH29PriorRows(curr.filter(x=>x[f.id_key]!==r.id),table,{strict:true}));
   for(const k of Object.keys(r.after).filter(k=>k!==f.id_key)){
    const corrupt=curr.map(x=>x[f.id_key]===r.id?{...x,[k]:x[k]+'誤'}:x);
    assert.throws(()=>projectNH29PriorRows(corrupt,table,{strict:true}),r.id+' '+k);
   }
  }
  if(f.rows.length)assert.throws(()=>projectNH29PriorRaw(Buffer.concat([raw,Buffer.from('\n')]),table,{strict:true}));
 }
 assert.equal(count,29);assert.equal(audit.tables.general_notes.rows.length,27);assert.equal(audit.tables.hostplants.rows.length,2);
 const keys=read('normalized_data/plant_identification_keys.csv');
 assert.equal(sha(keys),audit.plant_identification_keys.sha256);assert.equal(parse(keys).length,414);
});
test('canonical source entries and exact locator-only patches roundtrip without metadata drift',()=>{
 const f=audit.bibliography,raw=projectN12PriorBib(f.file,read(f.file),{strict:true});
 assert.equal(sha(raw),f.after_sha256);assert.equal(sha(projectNH29PriorBib(f.file,raw,{strict:true})),f.before_sha256);
 assert.throws(()=>projectNH29PriorBib(f.file,Buffer.concat([raw,Buffer.from(' ')]),{strict:true}));
 assert.equal(f.additions.length,19);assert.equal(new Set(f.additions.map(x=>x.key)).size,19);
 for(const x of f.additions)assert.deepEqual(projectN12PriorBibEntry(getBibliographyEntry(x.key),{strict:true}),x,x.key);
 for(const p of f.patches){
  const actual=projectN12PriorBibEntry(getBibliographyEntry(p.key),{strict:true});assert.deepEqual(actual,p.after_entry,p.key);
  assert.deepEqual(projectNH29PriorBibEntry(actual,{strict:true}),p.before_entry,p.key);
  assert.deepEqual({...actual,pageLinks:p.before_entry.pageLinks},{...p.before_entry,pageLinks:p.before_entry.pageLinks});
  assert.deepEqual(actual.pageLinks,{...(p.before_entry.pageLinks||{}),...p.added});
  assert.throws(()=>projectNH29PriorBibEntry({...actual,title:actual.title+'誤'},{strict:true}),p.key);
  for(const [l,u] of Object.entries(actual.pageLinks||{}))assert.equal(getSourceLink(p.key+' '+l),u,p.key+' '+l);
 }
});
test('verified distribution and ecology records do not acquire invented season, host, or taxon rank',()=>{
 const locator=new Map(audit.sourceResolution.results.map(x=>[x.id,x]));
 assert.equal(locator.size,29);
 let dist=0,ecology=0;
 for(const {after:r} of audit.tables.general_notes.rows){
  const i={generalNotes:[{...r,type:r.note_type}]};
  const d=buildInsectDetailNotes(i),l=locator.get(r.record_id);assert(l);
  if(r.note_type==='分布'){
   dist++;assert.equal(d.distributionNotes.length,1);assert.equal(d.distributionNotes[0].content,r.content.trim());
   assert.deepEqual(getInsectSeasonMonths(i),[]);assert.equal(d.distributionNotes[0].sources.length,1);
   assert.equal(getSourceLink(d.distributionNotes[0].sources[0]),l.href,r.record_id);
  }else{
   ecology++;assert.equal(r.record_id,'note-katoimada2025-H633-salix-cardiophylla');
   assert.deepEqual(d.seasonRecords,[]);assert.equal(d.ecologyNotes.length,1);assert.equal(d.ecologyNotes[0].content,r.content);
   assert.equal(getSourceLink(d.ecologyNotes[0].sources[0]),l.href,r.record_id);
  }
 }
 assert.equal(dist,26);assert.equal(ecology,1);
 for(const {after:r} of audit.tables.hostplants.rows){
  const l=locator.get(r.record_id);assert(l);const h=normalizeHostRecord(r);assert.equal(getPlantRecordRole(h),'host');
  assert.equal(getSourceLink(r.reference),l.href,r.record_id);
  if(r.record_id==='host-chen2013-23236-populus'){
   assert.equal(r.plant_name,'ハコヤナギ類');assert.equal(r.plant_family,'ヤナギ科');assert.equal(r.observation_type,'野外（国外）');assert.equal(r.life_stage,'幼虫');assert.equal(r.plant_part,'');assert.match(r.notes,/種不明/);assert.match(r.notes,/野外の摂食部位は明記されない/);
  }else assert.equal(r.record_id,'hostplant-setokuchi1993-21033-satoukibi');
 }
});
