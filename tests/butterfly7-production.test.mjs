import {projectPlantSpecimenRead} from './helpers/plantNonblank97History.mjs';
import {projectElevenMothNomenclaturePriorCsv,projectElevenRouteHistoryPrior} from './helpers/eleven-moth-nomenclature-successor.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects,applyEdits} from '../scripts/lib/csvQuality.mjs';
import {projectTamaderaHistoricRead} from './helpers/tamadera2025-21795-successor.mjs';
import {butterfly7 as f,projectButterfly7PriorCsv,projectButterfly7HistoricRead} from './helpers/butterfly7-production-successor.mjs';
const read=p=>{const raw=projectTamaderaHistoricRead(p,fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'));return p.endsWith('/insects.csv')?projectElevenMothNomenclaturePriorCsv(raw):projectElevenRouteHistoryPrior(p,raw);},sha=x=>createHash('sha256').update(x).digest('hex');
const rows=s=>toObjects(parseCsv(s)).map(({__recordIndex,...r})=>r);
test('seven independently original-verified butterfly species are exact append-only additions; every previously known row and other raw record is untouched',()=>{
 const raw=read('normalized_data/insects.csv');assert.equal(raw,read('public/insects.csv'));
 const prior=projectButterfly7PriorCsv(raw),before=rows(prior),after=rows(raw);
 assert.equal(before.length,10078);assert.equal(after.length,10085);
 assert.equal(new Set(after.map(r=>r.insect_id)).size,10085);assert.deepEqual(after,[...before,...f.changes.map(c=>c.after)]);
 assert.equal(f.changes.length,7);
 const ids=new Set(f.changes.map(c=>c.id));
 for(const c of f.changes){
  assert.equal(c.id,c.after.insect_id);assert(c.evidence.independent_actual_visual);
  assert.deepEqual(c.hostplants,[]);assert.deepEqual(c.general_notes,[]);
  assert(!before.some(r=>r.insect_id===c.id||r.japanese_name===c.after.japanese_name||(r.genus===c.after.genus&&r.species===c.after.species)));
  assert.equal(c.after.notes,'');assert.equal(c.after.subspecies,'');
 }
 for(const [p,h] of Object.entries(f.protected_sha256))assert.equal(sha(projectPlantSpecimenRead(p,read(p))),h,p);
 for(const p of ['public/hostplants.csv','public/general_notes.csv'])assert(rows(read(p)).every(r=>!ids.has(r.insect_id)));
 assert.throws(()=>projectButterfly7PriorCsv(prior));
 const parsed=parseCsv(raw);
 for(const c of f.changes){const r=toObjects(parsed).find(x=>x.insect_id===c.id);for(const [k,v] of Object.entries(c.after))assert.throws(()=>projectButterfly7PriorCsv(applyEdits(raw,parsed.records,[{recordIndex:r.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:v+'__tamper'}])));}
 assert.equal(projectButterfly7HistoricRead('normalized_data/insects.csv',raw),prior);
 assert.equal(projectButterfly7HistoricRead('other.csv',raw),raw);
});
