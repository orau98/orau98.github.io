import {projectNH29PriorBibEntry} from '../scripts/lib/nh29History.mjs';
import {projectSourceAdditionsPriorBib} from './helpers/twenty-second-source-additions-successor.mjs';
import {projectTakizawaPriorRaw} from './helpers/twentieth-takizawa-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import Papa from 'papaparse';
import {createHash} from 'node:crypto';
import {menippus,projectMenippusPriorRaw,projectMenippusPriorRows,projectMenippusPriorBib} from './helpers/nineteenth-menippus-successor.mjs';
import {getReferenceMeta,getSourceLink} from '../src/utils/sourceLinks.js';
import {getBibliographyEntry} from '../src/utils/bibliography.js';
import {slugifyScientificLabel} from '../src/utils/englishNaming.js';
import {buildInsectPath} from '../src/utils/insectSlug.js';
const sha=x=>createHash('sha256').update(x).digest('hex');const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url));
const rows=raw=>{const p=Papa.parse(raw.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const canon=r=>JSON.stringify(r,Object.keys(r).sort());
test('two exact author glyph corrections and five primary-source hosts preserve all unrelated rows and prior routes',()=>{
 for(const [table,f] of Object.entries(menippus.tables)){
  const current=read('normalized_data/'+table+'.csv');assert.deepEqual(current,read('public/'+table+'.csv'));const raw=projectTakizawaPriorRaw(current,table);assert.equal(sha(raw),f.after_sha256);
  const prev=rows(projectMenippusPriorRaw(raw,table,{strict:true})),curr=rows(raw),key=table==='insects'?'insect_id':'record_id';assert.equal(prev.length,f.before_count);assert.equal(curr.length,f.after_count);assert.deepEqual(projectMenippusPriorRows(curr,table),prev);
  const changes=new Map(f.rows.map(r=>[r.id,r]));assert.deepEqual(curr,[...prev.map(r=>changes.get(r[key])?.after??r),...f.rows.filter(c=>!c.before).map(c=>c.after)]);
  const m=new Map(curr.map(r=>[r[key],r]));assert.equal(m.size,curr.length);
  for(const c of f.rows){assert.equal(sha(canon(c.after)),c.after_sha);assert.deepEqual(m.get(c.id),c.after);
   if(c.before){assert.equal(sha(canon(c.before)),c.before_sha);assert.deepEqual(Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]).sort(),['author','scientific_name']);assert.equal(slugifyScientificLabel(c.before.scientific_name),slugifyScientificLabel(c.after.scientific_name));for(const lang of ['ja','en']){const profile=r=>({id:r.insect_id,name:r.japanese_name,routeName:r.japanese_name,scientificName:r.scientific_name,type:'leafbeetle'});assert.equal(buildInsectPath(profile(c.before),lang),buildInsectPath(profile(c.after),lang));}}
   else assert(!prev.some(r=>r.record_id===c.id||r.insect_id===c.after.insect_id));
  }
  assert.throws(()=>projectMenippusPriorRaw(Buffer.concat([raw,Buffer.from('\n')]),table,{strict:true}));
 }
});
test('feeding stage and source pages reflect only the source observations',()=>{
 const path='src/utils/bibliographySupplement.js',raw=projectSourceAdditionsPriorBib(path,read(path));assert.equal(sha(raw),menippus.bibliography.after_sha256);assert.equal(sha(projectMenippusPriorBib(path,raw,{strict:true})),menippus.bibliography.before_sha256);
 for(const [k,v] of Object.entries(menippus.sources))assert.deepEqual(projectNH29PriorBibEntry(getBibliographyEntry(k),{strict:true}),v);
 const h=menippus.tables.hostplants.rows.map(r=>r.after);for(const r of h){assert(getSourceLink(r.reference));assert.equal(getReferenceMeta(r.reference).key,r.reference);}
 assert.deepEqual(h.slice(0,3).map(r=>[r.observation_type,r.plant_part,r.life_stage]),Array(3).fill(['文献','葉','成虫']));
 assert.deepEqual(h.slice(3).map(r=>[r.plant_name,r.plant_part,r.life_stage]),[['スギナ','茎','幼虫'],['ミズドクサ','','幼虫']]);assert(h[3].notes.includes('1995年7月9日'));assert(h[4].notes.includes('2023年6月30日'));
});
