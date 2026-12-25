import {projectThirteenthPriorRaw} from './helpers/thirteenth-taxonomy-successor.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {createHash} from 'node:crypto';
import Papa from 'papaparse';
import {buildInsectPath,findInsectByRouteName} from '../src/utils/insectSlug.js';
import {twelfth,projectTwelfthPriorRaw} from './helpers/twelfth-taxonomy-successor.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url));
const rows=raw=>{const {data,errors}=Papa.parse(raw.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(errors,[]);return data;};
const toRoute=r=>({id:r.insect_id,type:'moth',name:r.japanese_name,scientificName:r.scientific_name,genus:r.genus,species:r.species});
test('two exact species identity repairs preserve raw IDs, existing relations and canonical paths',()=>{
 const current=read('normalized_data/insects.csv');assert.deepEqual(current,read('public/insects.csv'));const raw=projectThirteenthPriorRaw(current,'insects');assert.equal(sha(raw),twelfth.after_sha256);
 const priorRaw=projectTwelfthPriorRaw(raw,'insects',{strict:true});assert.equal(sha(priorRaw),twelfth.before_sha256);
 const live=rows(raw),prior=rows(priorRaw);assert.equal(live.length,twelfth.row_count);
 const changes=new Map(twelfth.changes.map(c=>[c.before.insect_id,c]));
 assert.deepEqual(live,prior.map(r=>changes.get(r.insect_id)?.after??r));
 for(const c of twelfth.changes){
  const id=c.before.insect_id;assert.deepEqual(prior.find(r=>r.insect_id===id),c.before);
  assert.deepEqual(Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]),c.changed);
  assert.equal(live.filter(r=>r.genus===c.after.genus&&r.species===c.after.species).length,1);
  assert.equal(live.filter(r=>r.japanese_name===c.after.japanese_name).length,1);
  for(const l of ['ja','en'])assert.equal(buildInsectPath(toRoute(c.before),l),buildInsectPath(toRoute(c.after),l));
  const hr=rows(read('normalized_data/hostplants.csv')).filter(r=>r.insect_id===id);
  const nr=rows(read('normalized_data/general_notes.csv')).filter(r=>r.insect_id===id);
  assert.deepEqual(hr.concat(nr),(c.linked_rows??[]).map(x=>x[2]));
  const routes=live.map(toRoute);
  assert.equal(findInsectByRouteName(routes,c.after.japanese_name,'moth')?.id,id);
  assert.equal(findInsectByRouteName(routes,c.after.scientific_name,'moth')?.id,id);
  assert.notEqual(findInsectByRouteName(routes,c.before.scientific_name,'moth')?.id,id);
  assert.equal(c.after.synonyms,c.before.synonyms);
 }
 const images=read('public/image_filenames.txt').toString('utf8');
 assert(!/Teleiodes[_ -]sp\b|Teleiodes[_ -]cylindiata\b|Epinotia[_ -]chalsiphalla\b|Pseudohedya[_ -]rubellana\b/i.test(images));
 assert.throws(()=>projectTwelfthPriorRaw(priorRaw,'insects',{strict:true}));
 assert.throws(()=>projectTwelfthPriorRaw(Buffer.concat([raw,Buffer.from('\n')]),'insects',{strict:true}));
});
