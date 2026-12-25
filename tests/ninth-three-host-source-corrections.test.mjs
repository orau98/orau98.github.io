import {projectFourteenthPriorRaw,projectFourteenthPriorBibliography} from './helpers/fourteenth-hhb17-successor.mjs';
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getReferenceMeta,getSourceLink} from '../src/utils/sourceLinks.js';
import {getHostPlantNoteCleanup} from '../src/utils/publicHostPlantNotes.js';
import {projectNinthPriorRaw,projectNinthPriorBibliography,ninth,shaNinth} from './helpers/ninth-three-host-successor.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const rows=raw=>toObjects(parseCsv(raw)).map(({__recordIndex,...r})=>r);
const canon=r=>JSON.stringify(r,Object.keys(r).sort());
test('three corrected provenance rows preserve exact insect–plant associations, validated captive role and independent handbook record',()=>{
 const latest=read('normalized_data/hostplants.csv');assert.equal(latest,read('public/hostplants.csv'));const current=projectFourteenthPriorRaw(latest,'hostplants');
 assert.equal(shaNinth(current),ninth.after_sha256);
 const raw=projectNinthPriorRaw(current,'hostplants',{strict:true});assert.equal(shaNinth(raw),ninth.before_sha256);
 const prior=rows(raw),actual=rows(current);assert.equal(prior.length,ninth.row_count);assert.equal(actual.length,prior.length);
 const map=new Map(ninth.changes.map(c=>[c.id,c]));assert.equal(map.size,3);
 assert.deepEqual(actual,prior.map(r=>map.get(r.record_id)?.after||r));
 const a=new Map(actual.map(r=>[r.record_id,r])),b=new Map(prior.map(r=>[r.record_id,r]));
 for(const c of ninth.changes){
  assert.deepEqual(b.get(c.id),c.before);assert.equal(shaNinth(canon(c.before)),c.before_sha256);assert.deepEqual(a.get(c.id),c.after);assert.equal(shaNinth(canon(c.after)),c.after_sha256);
  assert.deepEqual(Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]).sort(),[...c.exact_fields].sort());
  for(const k of ['record_id','insect_id','plant_name','plant_family'])assert.equal(c.after[k],c.before[k]);
  assert.equal(getHostPlantNoteCleanup(c.after.notes).note,c.after.notes);
  assert.equal(getSourceLink(c.after.reference),ninth.resolved_urls[c.id]);assert.equal(getReferenceMeta(c.after.reference).key,c.after.reference);
  assert.throws(()=>projectNinthPriorRaw(current.replace(c.corrected_text,c.original_text),'hostplants',{strict:true}));
 }
 for(const [id,sha,row] of ninth.protected){assert.deepEqual(a.get(id),row);assert.equal(shaNinth(canon(a.get(id))),sha);}
 const h369=a.get('host-watanabe-1986-seed-beetles-h369-soramame'),h370=a.get('host-watanabe-1986-seed-beetles-h370-azuki'),iwata=a.get('host-literature-20261201-079');
 assert.equal(h369.observation_type,'文献');assert.equal(h369.plant_part,'');assert.equal(h369.life_stage,'');
 assert.equal(h370.observation_type,'飼育');assert.equal(h370.plant_part,'種子');assert.equal(h370.life_stage,'幼虫');assert.match(h370.notes,/大納言アズキ/);
 assert.equal(getSourceLink('watanabe-1986-seed-beetles p. 2'),'https://www.maff.go.jp/pps/j/guidance/r_bulletin/pdf/rb022-001.pdf#page=2');
 assert.match(iwata.notes,/オウトウ/);assert.match(iwata.notes,/学名・品種を明記していない/);
 assert.equal(JSON.parse(read('normalized_data/ylist-lite.json')).aliasToCanonical['オウトウ'],'セイヨウミザクラ');
 assert.throws(()=>projectNinthPriorRaw(raw,'hostplants',{strict:true}));assert.throws(()=>projectNinthPriorRaw(current+'\n','hostplants',{strict:true}));
});
test('new precise source entries restore the exact prior bibliography without changing other links',()=>{
 for(const [path,f] of Object.entries(ninth.bibliography)){
  const raw=projectFourteenthPriorBibliography(path,read(path));assert.equal(shaNinth(raw),f.after_sha256);
  const prior=projectNinthPriorBibliography(path,raw,{strict:true});assert.equal(shaNinth(prior),f.before_sha256);
  assert.throws(()=>projectNinthPriorBibliography(path,prior,{strict:true}));
  assert.throws(()=>projectNinthPriorBibliography(path,raw+'\n',{strict:true}));
 }
});
