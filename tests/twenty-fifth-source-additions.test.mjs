import {projectPlantSpecimenRead} from './helpers/plantNonblank97History.mjs';
import {projectLaterPriorBibEntry} from '../scripts/lib/laterSourceHistory.mjs';
import { projectNext33PriorRaw, projectNext33PriorBib } from '../scripts/lib/next33History.mjs';
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import Papa from 'papaparse';
import {createHash} from 'node:crypto';
import {future8,projectFuture8PriorRows,projectFuture8PriorRaw,projectFuture8PriorBib} from './helpers/twenty-fifth-source-additions-successor.mjs';
import {getBibliographyEntry} from '../src/utils/bibliography.js';
import {getSourceLink} from '../src/utils/sourceLinks.js';
const sha=x=>createHash('sha256').update(x).digest('hex');
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url));
const rows=raw=>{const p=Papa.parse(raw.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const canon=r=>JSON.stringify(r,Object.keys(r).sort());
test('8 exact source-audited records preserve prior bytes, roles, and all other records',()=>{
 assert.equal(future8.parent_commit,'cb6bc5f5b804b7a96165cea1ce16906e4de1a21d');
 assert.equal(future8.parent_tree_expected,'b51f85c471a47994546eedde42fbeebd9d397c45');
 const counts={insects:0,hostplants:3,general_notes:5,plant_profiles:0};let delta=0,strict=0,edits=0;
 for(const [table,f] of Object.entries(future8.tables)){
  assert.equal(f.rows.length,counts[table]);
  const latest=projectPlantSpecimenRead('normalized_data/'+table+'.csv',read('normalized_data/'+table+'.csv'));if(table!=='plant_profiles')assert.deepEqual(latest,read('public/'+table+'.csv'));const raw=projectNext33PriorRaw(latest,table,{strict:true});assert.equal(sha(raw),f.after_sha256);
  const before=projectFuture8PriorRaw(raw,table,{strict:true});assert.equal(sha(before),f.before_sha256);
  const a=rows(raw),b=rows(before);assert.deepEqual(projectFuture8PriorRows(a,table),b);
  assert.equal(a.length,f.after_count);assert.equal(b.length,f.before_count);
  const id=f.id_key,idx=new Map(f.rows.map(r=>[r.id,r]));assert.equal(idx.size,f.rows.length);
  assert.deepEqual(a,[...b.map(r=>idx.get(r[id])?.after??r),...f.rows.filter(r=>r.before===null).map(r=>r.after)]);
  for(const r of f.rows){
   assert.equal(sha(canon(r.after)),r.after_sha);assert.deepEqual(a[r.after_index-1],r.after);
   if(r.before){
    assert.equal(sha(canon(r.before)),r.before_sha);assert.equal(table,'hostplants');edits++;
    assert.deepEqual(Object.keys(r.after).filter(k=>r.after[k]!==r.before[k]).sort(),['life_stage','notes','observation_type']);
    assert.equal(r.before.observation_type,'野外（国内）');assert.equal(r.after.observation_type,'文献');assert.equal(r.after.life_stage,'');assert.equal(r.after.plant_part,'葉');
   }else assert.ok(!b.some(x=>x[id]===r.id));
   assert.ok(!r.id.startsWith('candidate-'));strict+=Number(r.strict_after)-Number(r.strict_before);
   assert.ok(getSourceLink(r.after.reference),r.id);
   if(table==='general_notes'){
    const entry=getBibliographyEntry(r.after.reference);const key='p. '+r.after.page;
    assert.ok(entry?.pageLinks?.[key],r.id);
    assert.equal(getSourceLink(r.after.reference+' '+key),entry.pageLinks[key],r.id);
   }
  }
  delta+=f.after_count-f.before_count;
  assert.throws(()=>projectFuture8PriorRaw(Buffer.concat([raw,Buffer.from('\n')]),table,{strict:true}));
 }
 assert.equal(delta,6);assert.equal(strict,8);assert.equal(edits,2);
});
test('four new bibliography records and six reference sources preserve exact prior bytes',()=>{
 const f=future8.bibliography,raw=projectNext33PriorBib('src/utils/bibliographySupplement.js',read('src/utils/bibliographySupplement.js'),{strict:true});assert.equal(sha(raw),f.after_sha256);
 assert.equal(sha(projectFuture8PriorBib('src/utils/bibliographySupplement.js',raw,{strict:true})),f.before_sha256);
 assert.throws(()=>projectFuture8PriorBib('src/utils/bibliographySupplement.js',Buffer.concat([raw,Buffer.from('\n')]),{strict:true}));
 assert.equal(f.additions.length,4);assert.equal(f.updates.length,0);
 for(const e of f.additions){
  assert.deepEqual(projectLaterPriorBibEntry(getBibliographyEntry(e.key)),e,e.key);
  for(const [loc,url] of Object.entries(e.pageLinks||{})){
   assert.equal(getSourceLink(e.key+' '+loc),url,e.key+' '+loc);
  }
 }
 const hosts=future8.tables.hostplants.rows;
 assert.equal(getSourceLink(hosts[0].after.reference),getBibliographyEntry('okinawa-2006-gorenshi-pest-special-report').pageLinks['Fig. 7']);
 assert.equal(hosts[0].after.observation_type,'文献');assert.equal(hosts[0].after.plant_part,'花芽');assert.match(hosts[0].after.notes,/現地調査では幼虫の加害は観察されていない/);
});
