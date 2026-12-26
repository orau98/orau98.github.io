import { beforeAdultEcologyRows } from './helpers/adult-ecology-history.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { parseCsv, toObjects } from '../scripts/lib/csvQuality.mjs';
import { buildInsectPath, findInsectByRouteName } from '../src/utils/insectSlug.js';
import { getPreviousInsectMetaSlug, getPreviousInsectRouteNames } from '../src/utils/insectScientificName.js';
import { resolveInsectDetail } from '../src/utils/insectDetailRoute.js';
import { slugifyScientificLabel } from '../src/utils/englishNaming.js';
const bytes=fs.readFileSync('data/source_audits/dec23-nomenclature-nine-2026-12-23.json');
const fixture=JSON.parse(bytes);
const plain=r=>Object.fromEntries(Object.entries(r).filter(([k])=>k!=='__recordIndex'));
function load(name){
 const a=fs.readFileSync('normalized_data/'+name), b=fs.readFileSync('public/'+name);
 assert.deepEqual(a,b);
 return toObjects(parseCsv(a.toString('utf8'))).map(plain);
}
const rows=load('insects.csv'),hosts=load('hostplants.csv'),notes=beforeAdultEcologyRows(load('general_notes.csv'), 'general_notes');
function validate(data){
 const map=new Map(data.map(r=>[r.insect_id,r]));
 assert.equal(map.size,data.length);
 for(const x of fixture){
  assert.deepEqual(map.get(x.id),x.after,x.id);
  const changed=Object.keys(x.before).filter(k=>x.before[k]!==x.after[k]).sort();
  assert.deepEqual(changed,Object.keys(x.delta).sort());
  assert.ok(changed.every(k=>['genus','species','author','year','scientific_name'].includes(k)));
  assert.equal(x.before.insect_id,x.after.insect_id);
  assert.equal(x.before.synonyms,x.after.synonyms);
  assert.deepEqual(hosts.filter(r=>r.insect_id===x.id),x.linked.hostplants);
  assert.deepEqual(notes.filter(r=>r.insect_id===x.id),x.linked.general_notes);
 }
}
test('nine original nomenclature corrections exact sealed rows, mirrors and linked records unchanged',()=>{
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),'66a7603b84689c7ef875a44b874e2ab79fcac98bdfe1a0b9026efea412ff1f22');
 assert.equal(fixture.length,9);assert.equal(new Set(fixture.map(x=>x.id)).size,9);validate(rows);
});
test('individual rollback or unrelated mutation rejected',()=>{
 for(const x of fixture){
  assert.throws(()=>validate(rows.map(r=>r.insect_id===x.id?x.before:r)),{name:'AssertionError'});
  assert.throws(()=>validate(rows.map(r=>r.insect_id===x.id?{...r,notes:'未確認'}:r)),{name:'AssertionError'});
 }
});
test('old and new Japanese/English routes keep the stable species ID; no synonyms changed',()=>{
 const profile=(r,type)=>({id:r.insect_id,name:r.japanese_name||r.scientific_name,routeName:r.japanese_name||r.scientific_name,scientificName:r.scientific_name,type});
 for(const x of fixture){
  const profiles=rows.filter(r=>r.family===x.after.family).map(r=>profile(r,x.type));
  assert.equal(getPreviousInsectMetaSlug(x.id),x.technical_route.oldSlug);
  assert.equal(slugifyScientificLabel(x.after.scientific_name),x.technical_route.newSlug);
  assert.deepEqual(getPreviousInsectRouteNames(x.id),x.technical_route.names);
  for(const n of [x.before.scientific_name,x.after.scientific_name])assert.equal(findInsectByRouteName(profiles,n,x.type)?.id,x.id,n);
  for(const locale of ['ja','en'])for(const p of [profile(x.before,x.type),profile(x.after,x.type)]){
   const param=buildInsectPath(p,locale).split('/').filter(Boolean).at(-1);
   assert.equal(resolveInsectDetail(profiles,param,x.type).insect?.id,x.id,param);
  }
 }
});
