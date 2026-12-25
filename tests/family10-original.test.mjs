import {projectButterfly4PriorCsv} from './helpers/a-butterfly4-successor.mjs';
import {projectScolytinaeSafe5PriorCsv} from './helpers/scolytinaeSafe5-successor.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import crypto from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getPreviousInsectMetaSlug,getPreviousInsectRouteNames,getInsectIdByPreviousRouteName} from '../src/utils/insectScientificName.js';
const read=p=>{const raw=fs.readFileSync(new URL(p,import.meta.url),'utf8');return p.endsWith('/insects.csv')?projectButterfly4PriorCsv(raw):raw};const raw=read('../data/source_audits/family10-original-name-fields-2026-12-24.json'),f=JSON.parse(raw);
const rows=p=>toObjects(parseCsv(read(p))).map(({__recordIndex,...r})=>r);
const exact=(r,e)=>Boolean(r)&&Object.keys(r).length===Object.keys(e).length&&Object.entries(e).every(([k,v])=>r[k]===v);
test('ten exact original name-component corrections preserve all other fields, stable IDs, SC format and linked evidence',()=>{
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'5b2c0ad055bfe38df4fe7314e9185b42b21f81add8f26497bab312834038bf24');
 assert.equal(read('../normalized_data/insects.csv'),read('../public/insects.csv'));const all=rows('../normalized_data/insects.csv'),by=new Map(all.map(r=>[r.insect_id,r]));assert.equal(by.size,10079);
 assert.equal(f.changes.length,10);assert.equal(f.holds.length,2);const ids=new Set(f.changes.map(c=>c.id));assert.equal(ids.size,10);
 for(const c of f.changes){
  assert.ok(exact(by.get(c.id),c.after),c.id);assert.equal(Object.keys(c.before).length,21);const delta=Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]);
  assert.ok(delta.every(k=>['scientific_name','author','year','species','subspecies'].includes(k)),c.id);
  if(c.id==='species-SC044'||c.id==='species-SC033')assert.deepEqual(delta,['scientific_name']);
  if(c.id==='species-H632'){assert.deepEqual(delta,['subspecies','author']);assert.equal(c.after.scientific_name,c.before.scientific_name);}
  assert.ok(c.evidence.every(e=>/^[0-9a-f]{64}$/.test(e.sha256)));assert.ok(!exact(c.before,c.after));
  for(const[k,v]of Object.entries(c.after))assert.ok(!exact({...c.after,[k]:v+'tamper'},c.after),c.id+' '+k);
 }
 for(const h of f.holds)assert.ok(exact(by.get(h.id),h.before),h.id);
 const sc=toObjects(parseCsv(projectScolytinaeSafe5PriorCsv(read('../normalized_data/insects.csv')))).filter(r=>/^species-SC\d{3}$/.test(r.insect_id));assert.equal(sc.length,322);assert.deepEqual(sc.filter(r=>r.author.startsWith('(')).map(r=>r.insect_id),['species-SC287']);
 for(const [name,expected]of [['hostplants',f.host_rows],['general_notes',f.note_rows]]){
  assert.equal(read('../normalized_data/'+name+'.csv'),read('../public/'+name+'.csv'));assert.deepEqual(rows('../normalized_data/'+name+'.csv').filter(r=>ids.has(r.insect_id)),expected);
 }
});
test('former scientific metadata filenames and the nameless Amasa clean entrance stay technical only',()=>{
 for(const [id,slug] of Object.entries(f.old_meta_slugs))assert.equal(getPreviousInsectMetaSlug(id),slug);
 for(const [id,names]of Object.entries(f.former_clean_names)){assert.deepEqual(getPreviousInsectRouteNames(id),names);for(const name of names)assert.equal(getInsectIdByPreviousRouteName(name),id);}
 const sc=f.changes.find(c=>c.id==='species-SC224');assert.equal(sc.before.japanese_name,'');assert.equal(sc.after.japanese_name,'');assert.equal(sc.before.synonyms,sc.after.synonyms);
});
