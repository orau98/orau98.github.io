import {readPendingEightSolo} from '../scripts/lib/pendingEightHistory.mjs';
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import Papa from 'papaparse';
import { readResidualTaxonomy7, projectResidualTaxonomy7Raw, projectResidualTaxonomy7Rows, projectResidualTaxonomy7Technical } from '../scripts/lib/residualTaxonomy7History.mjs';
import { buildInsectPath, findInsectByRouteName } from '../src/utils/insectSlug.js';
import { getPreviousInsectMetaSlug } from '../src/utils/insectScientificName.js';
import { slugifyScientificLabel } from '../src/utils/englishNaming.js';
const sha=x=>createHash('sha256').update(x).digest('hex');
const read=p=>readPendingEightSolo(p,fs.readFileSync(new URL('../'+p,import.meta.url)),'atlas-taxonomy7-future-draft');
const parse=b=>{const p=Papa.parse(b.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const f=readResidualTaxonomy7(),raw=read('normalized_data/insects.csv'),rows=parse(raw),prior=projectResidualTaxonomy7Raw(raw,'insects',{strict:true}),old=parse(prior);
const toRoute=r=>({id:r.insect_id,type:'moth',name:r.japanese_name,routeName:r.japanese_name,scientificName:r.scientific_name,synonyms:r.synonyms});
test('seven exact corrections, mirrors and unrelated tables are byte-preserved',()=>{
 assert.equal(sha(raw),f.insects.after_sha256);assert.deepEqual(raw,read('public/insects.csv'));
 assert.equal(sha(prior),f.insects.before_sha256);
 assert.deepEqual(projectResidualTaxonomy7Rows(rows,'insects',{strict:true}),old);
 assert.equal(rows.length,f.insects.count);assert.equal(new Set(rows.map(r=>r.insect_id)).size,rows.length);
 const changes=new Map(f.insects.rows.map(r=>[r.id,r]));
 assert.deepEqual(rows,old.map(r=>changes.get(r.insect_id)?.after??r));
 for(const x of f.insects.rows) {
  assert.deepEqual(old.find(r=>r.insect_id===x.id),x.before);
  assert.deepEqual(rows.find(r=>r.insect_id===x.id),x.after);
  assert.throws(()=>projectResidualTaxonomy7Raw(raw.toString().replace(x.corrected_text,x.original_text),'insects',{strict:true}));
  assert.throws(()=>projectResidualTaxonomy7Rows(rows.map(r=>r.insect_id===x.id?{...r,notes:r.notes+'誤'}:r),'insects',{strict:true}));
  for(const p of ['normalized_data/hostplants.csv','normalized_data/general_notes.csv'])assert.equal(parse(read(p)).filter(r=>r.insect_id===x.id).length,0,x.id);
 }
 for(const [p,h] of Object.entries(f.protected_sha256))assert.equal(sha(read(p)),h,p);
 assert.throws(()=>projectResidualTaxonomy7Raw(Buffer.concat([raw,Buffer.from('\n')]),'insects',{strict:true}));
 assert.throws(()=>projectResidualTaxonomy7Rows([...rows].reverse(),'insects',{strict:true}));
});
test('stable Japanese and English canonical paths, former scientific aliases and exact metadata slug pins',()=>{
 const routes=rows.map(toRoute), priorPins=JSON.parse(projectResidualTaxonomy7Technical('scripts/lib/previousInsectMetaSlugs.json',read('scripts/lib/previousInsectMetaSlugs.json'),{strict:true}));
 assert.deepEqual(JSON.parse(read('scripts/lib/previousInsectMetaSlugs.json')),{...priorPins,...f.metaPins});
 for(const [p,v] of Object.entries(f.technical)){
  const bytes=read(p);assert.equal(sha(bytes),v.after_sha256);assert.equal(sha(projectResidualTaxonomy7Technical(p,bytes,{strict:true})),v.before_sha256);
  assert.throws(()=>projectResidualTaxonomy7Technical(p,Buffer.concat([bytes,Buffer.from('\n')]),{strict:true}));
 }
 for(const x of f.insects.rows){
  for(const locale of ['ja','en'])assert.equal(buildInsectPath(toRoute(x.before),locale),buildInsectPath(toRoute(x.after),locale));
  assert.equal(findInsectByRouteName(routes,x.after.japanese_name,'moth')?.id,x.id);
  if(f.metaPins[x.id]){
   assert.equal(getPreviousInsectMetaSlug(x.id),f.metaPins[x.id]);
   assert.equal(slugifyScientificLabel(x.before.scientific_name),f.metaPins[x.id]);
   assert.equal(findInsectByRouteName(routes,x.before.scientific_name,'moth')?.id,x.id);
   assert.equal(findInsectByRouteName(routes,x.after.scientific_name,'moth')?.id,x.id);
   assert.equal(x.after.synonyms,x.before.scientific_name);
  } else {
   for(const key of ['subfamily','subfamily_jp','tribe','tribe_jp'])assert.equal(x.after[key],'');
  }
 }
});
