import fs from 'node:fs';
import {projectNewHostPriorRaw} from './helpers/seventeenth-new-host-successor.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import Papa from 'papaparse';
import {createHash} from 'node:crypto';
import {getReferenceMeta,getSourceLink} from '../src/utils/sourceLinks.js';
import {jinbo,projectJinboPriorRaw,projectJinboPriorRows} from './helpers/sixteenth-jinbo-successor.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url));
const rows=raw=>{const p=Papa.parse(raw.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const canon=r=>JSON.stringify(r,Object.keys(r).sort());
test('Jinbo and Osada three exact source corrections (one archive) preserve independent records and unrelated raw rows',()=>{
 for(const [table,f] of Object.entries(jinbo.tables)){
  const current=read('normalized_data/'+table+'.csv');assert.deepEqual(current,read('public/'+table+'.csv'));const raw=projectNewHostPriorRaw(current,table,{strict:true});assert.equal(sha(raw),f.after_sha256);
  const prev=rows(projectJinboPriorRaw(raw,table,{strict:true})),curr=rows(raw);assert.equal(prev.length,f.before_count);assert.equal(curr.length,f.after_count);
  const fixes=new Map(f.rows.map(c=>[c.id,c]));assert.deepEqual(curr,prev.flatMap(r=>fixes.has(r.record_id)?(fixes.get(r.record_id).after?[fixes.get(r.record_id).after]:[]):[r]));
  assert.deepEqual(projectJinboPriorRows(curr,table),prev);
  const m=new Map(curr.map(r=>[r.record_id,r]));
  for(const c of f.rows){assert.equal(sha(canon(c.before)),c.before_sha);if(c.after){assert.equal(sha(canon(c.after)),c.after_sha);assert.deepEqual(m.get(c.id),c.after);}else assert(!m.has(c.id));}
  for(const r of jinbo.retained.filter(x=>x.table===table))assert.deepEqual(m.get(r.row.record_id),r.row);
  assert.throws(()=>projectJinboPriorRaw(Buffer.concat([raw,Buffer.from('\n')]),table,{strict:true}));
  if(table==='hostplants'){
   const r=m.get('host-literature2-20261201-051');assert.equal(r.insect_id,'species-0462');assert.equal(r.observation_type,'飼育');assert.equal(r.plant_part,'');assert.equal(r.life_stage,'幼虫');assert.equal(getReferenceMeta(r.reference).key,'jinbo-et-al-2019-shirokanedai p. 79');assert.match(getSourceLink(r.reference),/#page=7$/);
   assert(!m.has('host-literature2-20261201-052'));assert([...m.values()].some(x=>x.insect_id==='species-0428'&&x.plant_name==='シイ類'));
  }else{
   const r=m.get('note-literature2-20261201-048');assert.match(r.content,/菌の種類は原著に記載されておらず/);assert(!r.content.includes('未同定'));assert.equal(getReferenceMeta(r.reference).key,'osada-hirowatari-2016-morophaga');
  }
 }
});
