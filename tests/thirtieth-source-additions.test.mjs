import {projectN8PriorRaw,projectN8PriorBib,projectN8PriorBibEntry} from '../scripts/lib/n8NextHistory.mjs';
import {projectH8PriorRaw} from '../scripts/lib/h8History.mjs';
import {projectStructural7PriorRaw} from '../scripts/lib/structural7History.mjs';
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import Papa from 'papaparse';
import {readN12Audit,projectN12PriorRaw,projectN12PriorRows,projectN12PriorBib,projectN12PriorBibEntry} from '../scripts/lib/n12History.mjs';
import {getBibliographyEntry} from '../src/utils/bibliography.js';
import {getSourceLink} from '../src/utils/sourceLinks.js';
import {buildInsectDetailNotes,getInsectSeasonMonths} from '../src/utils/insectDetailNotes.js';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url));
const sha=x=>createHash('sha256').update(x).digest('hex');
const rowHash=r=>sha(JSON.stringify(Object.fromEntries(Object.keys(r).sort().map(k=>[k,r[k]]))));
const parse=b=>{const p=Papa.parse(b.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const audit=readN12Audit();
test('12 exact original-source additions preserve old rows, IDs, mirrors and new plant key table',()=>{
 let count=0;
 for(const [table,f] of Object.entries(audit.tables)){
  const live=read('normalized_data/'+table+'.csv');
  if(table!=='plant_profiles')assert.deepEqual(live,read('public/'+table+'.csv'));
  const raw=projectStructural7PriorRaw(projectH8PriorRaw(projectN8PriorRaw(live,table,{strict:true}),table,{strict:true}),table,{strict:true});
  assert.equal(sha(raw),f.after_sha256,table);
  const master=projectN12PriorRaw(raw,table,{strict:true});
  assert.equal(sha(master),f.before_sha256,table);
  const curr=parse(raw),old=parse(master);
  assert.equal(curr.length,f.after_count);assert.equal(old.length,f.before_count);
  const replacements=new Map(f.rows.filter(r=>r.before!==null).map(r=>[r.id,r.after]));
  assert.deepEqual(curr,[...old.map(r=>replacements.get(r[f.id_key])??r),...f.rows.filter(r=>r.before===null).map(r=>r.after)]);
  assert.deepEqual(projectN12PriorRows(curr,table,{strict:true}),old);
  assert.deepEqual(projectN12PriorRows(old,table,{strict:true}),old);
  assert.deepEqual(projectN12PriorRaw(master,table,{strict:true}),master);
  assert.equal(new Set(curr.map(r=>r[f.id_key])).size,curr.length);
  for(const r of f.rows){
   count++;assert.deepEqual(curr[r.after_index-1],r.after);assert.equal(rowHash(r.after),r.after_sha);
   if(r.before===null) assert(!old.some(x=>x[f.id_key]===r.id));
   else {
    assert.equal(table,'insects');assert.deepEqual(old[r.after_index-1],r.before);assert.equal(rowHash(r.before),r.before_sha);
    assert.deepEqual(r.after,{...r.before,notes:'日本列島の甲虫全種目録(2026)参照。'});
    assert.equal(r.before.notes,'日本列島の甲虫全種目録(2026)参照。食草・生態情報は未入力。');assert.equal(r.strictBefore,false);
   }
   assert.throws(()=>projectN12PriorRows(curr.filter(x=>x[f.id_key]!==r.id),table,{strict:true}));
   for(const k of Object.keys(r.after).filter(k=>k!==f.id_key)){
    const corrupt=curr.map(x=>x[f.id_key]===r.id?{...x,[k]:x[k]+'誤'}:x);
    assert.throws(()=>projectN12PriorRows(corrupt,table,{strict:true}),r.id+' '+k);
   }
  }
  if(f.rows.length)assert.throws(()=>projectN12PriorRaw(Buffer.concat([raw,Buffer.from('\n')]),table,{strict:true}));
 }
 assert.equal(count,14);assert.equal(audit.tables.insects.rows.length,2);assert.equal(audit.tables.general_notes.rows.length,12);assert.equal(audit.tables.hostplants.rows.length,0);
 const keys=read('normalized_data/plant_identification_keys.csv');
 assert.equal(sha(keys),audit.plant_identification_keys.sha256);assert.equal(parse(keys).length,414);
});
test('canonical source entries and exact locator-only patches roundtrip without metadata drift',()=>{
 const f=audit.bibliography,raw=projectN8PriorBib(f.file,read(f.file),{strict:true});
 assert.equal(sha(raw),f.after_sha256);assert.equal(sha(projectN12PriorBib(f.file,raw,{strict:true})),f.before_sha256);
 assert.throws(()=>projectN12PriorBib(f.file,Buffer.concat([raw,Buffer.from(' ')]),{strict:true}));
 assert.equal(f.additions.length,8);assert.equal(new Set(f.additions.map(x=>x.key)).size,8);
 for(const x of f.additions)assert.deepEqual(projectN8PriorBibEntry(getBibliographyEntry(x.key),{strict:true}),x,x.key);
 for(const p of f.patches){
  const actual=projectN8PriorBibEntry(getBibliographyEntry(p.key),{strict:true});assert.deepEqual(actual,p.after_entry,p.key);
  assert.deepEqual(projectN12PriorBibEntry(actual,{strict:true}),p.before_entry,p.key);
  assert.deepEqual({...actual,pageLinks:p.before_entry.pageLinks},{...p.before_entry,pageLinks:p.before_entry.pageLinks});
  assert.deepEqual(actual.pageLinks,{...(p.before_entry.pageLinks||{}),...p.added});
  assert.throws(()=>projectN12PriorBibEntry({...actual,title:actual.title+'誤'},{strict:true}),p.key);
  for(const [l,u] of Object.entries(actual.pageLinks||{}))assert.equal(getSourceLink(p.key+' '+l),u,p.key+' '+l);
 }
});
test('verified distribution and ecology records do not acquire invented season, host, or taxon rank',()=>{
 const locator=new Map(audit.sourceResolution.results.map(x=>[x.id,x]));
 assert.equal(locator.size,12);
 let dist=0,ecology=0;
 for(const {after:r} of audit.tables.general_notes.rows){
  const i={generalNotes:[{...r,type:r.note_type}]};
  const d=buildInsectDetailNotes(i),l=locator.get(r.record_id);assert(l);
  if(r.note_type==='分布'){
   dist++;assert.equal(d.distributionNotes.length,1);assert.equal(d.distributionNotes[0].content,r.content.trim());
   assert.deepEqual(getInsectSeasonMonths(i),[]);assert.equal(d.distributionNotes[0].sources.length,1);
   assert.equal(getSourceLink(d.distributionNotes[0].sources[0]),l.href,r.record_id);
  }else{
   ecology++;assert.equal(r.record_id,'note-tabata2010-3185-larval-association');
   assert.deepEqual(d.seasonRecords,[]);assert.equal(d.ecologyNotes.length,1);assert.equal(d.ecologyNotes[0].content,r.content);
   assert.equal(getSourceLink(d.ecologyNotes[0].sources[0]),l.href,r.record_id);
  }
 }
 assert.equal(dist,11);assert.equal(ecology,1);
 assert.equal(audit.tables.hostplants.rows.length,0);
 const ecologyRow=audit.tables.general_notes.rows.find(x=>x.after.note_type==='生態情報').after;
 assert.match(ecologyRow.content,/幼虫が得られ/);
 assert.match(ecologyRow.content,/摂食観察、利用部位、採集日及び産地は明記されていない/);
});
