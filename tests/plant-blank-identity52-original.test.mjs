import {projectHabitat55ToPriorCsv} from './helpers/plantNonblank97History.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import crypto from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const raw=read('../data/source_audits/plant-blank-identity52-original-2026-12-23.json'),f=JSON.parse(raw);
const exact=(r,e)=>Boolean(r)&&Object.keys(r).length===Object.keys(e).length&&Object.entries(e).every(([k,v])=>r[k]===v);
test('52 original botanical names and hierarchy cells are completed only from blanks; all 39 uncertain original profiles stay blank',()=>{
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'c9cc8e54709dd1bdb088d5d07e1f38a994e49bc9aa1de04fdf903b5088e973f7');
 assert.deepEqual(f.counts,{rows:4884,blank_before:91,changed:52,blank_after:39});
 const rows=toObjects(parseCsv(projectHabitat55ToPriorCsv(read('../normalized_data/plant_profiles.csv')))).map(({__recordIndex,...r})=>r),by=new Map(rows.map(r=>[r.profile_id,r]));assert.equal(by.size,4884);
 const allowed=new Set(['scientific_name','family','family_latin','genus_jp','genus_scientific']);
 assert.equal(f.changes.length,52);assert.equal(f.holds.length,39);assert.equal(new Set([...f.changes,...f.holds].map(c=>c.id)).size,91);
 for(const c of f.changes){
  assert.ok(exact(by.get(c.id),c.after),c.id);assert.equal(Object.keys(c.before).length,18);assert.equal(c.before.scientific_name,'');
  const delta=Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]);assert.ok(delta.includes('scientific_name')&&delta.every(k=>allowed.has(k)&&c.before[k]===''&&c.after[k]),c.id);
  assert.equal(c.after.genus_scientific,c.after.scientific_name.split(' ')[0],c.id);assert.equal(c.evidence.volume,2);assert.match(c.evidence.source_image_sha256,/^[0-9a-f]{64}$/);
  assert.ok(!exact(c.before,c.after));for(const[k,v]of Object.entries(c.after))assert.ok(!exact({...c.after,[k]:v+'tamper'},c.after),c.id+' '+k);
 }
 for(const h of f.holds){assert.ok(exact(by.get(h.id),h.before),h.id);assert.equal(h.before.scientific_name,'');assert.equal(h.after,null)}
 assert.deepEqual(rows.filter(r=>!r.scientific_name).map(r=>r.profile_id).sort(),f.holds.map(c=>c.id).sort());
 const hold=f.holds.find(c=>c.id==='plant-profile-004768');assert.match(hold.reason,/var\. iwatensis.*subsp\. iwatensis/);
});
import {isOriginalDistinctPlantPair,restorePriorOriginalValues,applyOriginalSuccessors} from '../scripts/lib/plantOriginalSuccessors20261223.mjs';
test('two exact original rank pairs exempt the OCR heuristic only when both complete identities match',()=>{
 assert.equal(f.distinctPairs.length,2);
 for(const pair of f.distinctPairs){
  assert.ok(isOriginalDistinctPlantPair(pair.first,pair.second));assert.ok(isOriginalDistinctPlantPair(pair.second,pair.first));
  for(const[k,v]of Object.entries(pair.first))assert.equal(isOriginalDistinctPlantPair({...pair.first,[k]:v+'tamper'},pair.second),false,k);
  for(const[k,v]of Object.entries(pair.second))assert.equal(isOriginalDistinctPlantPair(pair.first,{...pair.second,[k]:v+'tamper'}),false,k);
  const c=f.changes.find(x=>x.id===pair.first.profile_id);assert.equal(isOriginalDistinctPlantPair(c.before,pair.second),false);
 }
 const rows=toObjects(parseCsv(read('../normalized_data/plant_profiles.csv'))).map(({__recordIndex,...r})=>r);
 const previous=restorePriorOriginalValues(rows);for(const c of f.changes)assert.deepEqual(previous.find(r=>r.profile_id===c.id),c.before);
 applyOriginalSuccessors(previous);assert.deepEqual(previous,rows);
});
import {getPreviousPlantMetaSlug,getRetainedPlantMetaSlug} from '../scripts/lib/plantMetaSlugHistory.mjs';
test('two former Japanese EN meta fallback URLs retain technical ownership while new scientific filenames remain natural',()=>{
 const entries=[['ハナハッカ','Origanum vulgare'],['オヤブジラミ','Torilis scabra']];
 for(const [name,scientific]of entries){const c=f.changes.find(x=>x.after.plant_name===name);assert.equal(c.after.scientific_name,scientific);assert.equal(getPreviousPlantMetaSlug(name),name);assert.equal(getRetainedPlantMetaSlug(name),'');}
 for(const c of f.changes)if(!entries.some(([name])=>name===c.after.plant_name))assert.equal(getPreviousPlantMetaSlug(c.after.plant_name),'');
 assert.equal(getRetainedPlantMetaSlug('クワイ'),'sagittaria-trifolia-2');
 const gen=read('../scripts/generate-meta-en-pages.mjs');assert.match(gen,/getPreviousPlantMetaSlug\(plantRecord.canonicalName\)/);assert.match(gen,/former plant metadata URL belongs to another record/);assert.match(gen,/legacyPlantNoindexPaths.add\(previousPath\)/);assert.match(gen,/noindex: routePath === misassignedMetaPath \|\| legacyPlantNoindexPaths.has\(routePath\)/);
});
