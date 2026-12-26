import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { parseCsv, toObjects } from '../scripts/lib/csvQuality.mjs';
import { buildInsectPath, findInsectByRouteName } from '../src/utils/insectSlug.js';
import { getPreviousInsectMetaSlug, getPreviousInsectRouteNames } from '../src/utils/insectScientificName.js';
import { resolveInsectDetail } from '../src/utils/insectDetailRoute.js';
import { slugifyScientificLabel } from '../src/utils/englishNaming.js';
import {projectHHBPriorRaw} from './helpers/eighteenth-hhb-successor.mjs';

const bytes=fs.readFileSync('data/source_audits/insect-simple-nomenclature-five-2026-12-23.json');
const fixture=JSON.parse(bytes);
const plain=r=>Object.fromEntries(Object.entries(r).filter(([k])=>k!=='__recordIndex'));
function load(name){
 const a=fs.readFileSync('normalized_data/'+name),b=fs.readFileSync('public/'+name);
 assert.deepEqual(a,b);
 return toObjects(parseCsv(projectHHBPriorRaw(a,name.slice(0,-4)).toString('utf8'))).map(plain);
}
const rows=load('insects.csv'), hosts=load('hostplants.csv'), notes=load('general_notes.csv');
function validate(data){
 const map=new Map(data.map(r=>[r.insect_id,r]));
 assert.equal(map.size,data.length);
 for(const x of fixture){
  assert.deepEqual(map.get(x.id),x.after,x.id);
  const changed=Object.keys(x.before).filter(k=>x.before[k]!==x.after[k]).sort();
  assert.deepEqual(changed,Object.keys(x.delta).sort());
  assert.ok(changed.every(k=>['author','year','scientific_name'].includes(k)));
  assert.equal(changed.length,2);
  assert.equal(x.before.insect_id,x.after.insect_id);
  assert.deepEqual(hosts.filter(r=>r.insect_id===x.id),x.linked.hostplants);
  assert.deepEqual(notes.filter(r=>r.insect_id===x.id),x.linked.general_notes);
 }
}
test('five primary-image nomenclature corrections exact sealed rows, mirror and linked source records unchanged',()=>{
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),'b69851f174222cccc1bc7635d4ea84b211aaed8d24e0ad93f24a3fbeb639f0d4');
 assert.equal(fixture.length,5);assert.equal(new Set(fixture.map(x=>x.id)).size,5);
 validate(rows);
});
test('each of five rejected on individual rollback or unrelated mutation',()=>{
 for(const x of fixture){
  assert.throws(()=>validate(rows.map(r=>r.insect_id===x.id?x.before:r)),{name:'AssertionError'});
  assert.throws(()=>validate(rows.map(r=>r.insect_id===x.id?{...r,notes:'未確認'}:r)),{name:'AssertionError'});
 }
});
test('old route history and English/Japanese canonical paths resolve same stable ID, no synonyms changed',()=>{
 const profile=r=>({id:r.insect_id,name:r.japanese_name||r.scientific_name,routeName:r.japanese_name||r.scientific_name,scientificName:r.scientific_name,type:'leafbeetle'});
 const profiles=rows.filter(r=>r.insect_id.startsWith('species-H')).map(profile);
 for(const x of fixture){
  assert.equal(getPreviousInsectMetaSlug(x.id),x.technical_route.oldSlug);
  assert.equal(slugifyScientificLabel(x.after.scientific_name),x.technical_route.newSlug);
  assert.deepEqual(getPreviousInsectRouteNames(x.id),x.technical_route.names);
  assert.equal(x.before.synonyms,x.after.synonyms);
  for(const name of [x.before.scientific_name,x.after.scientific_name])assert.equal(findInsectByRouteName(profiles,name,'leafbeetle')?.id,x.id);
  for(const locale of ['ja','en'])for(const p of [profile(x.before),profile(x.after)]){
   const param=buildInsectPath(p,locale).split('/').filter(Boolean).at(-1);
   assert.equal(resolveInsectDetail(profiles,param,'leafbeetle').insect?.id,x.id);
  }
 }
});
