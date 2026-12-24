import {projectCRelativePointer12PriorCsv} from './helpers/c-relative-pointer12-successor.mjs';
import fs from 'node:fs';import test from 'node:test';import assert from 'node:assert/strict';
import{parseCsv,toObjects}from '../scripts/lib/csvQuality.mjs';
import{generalNote11Fixture as f,projectGeneralNote11PriorCsv,projectGeneralNote11PriorMap}from './helpers/general-note11-successor.mjs';
import{getSourceLink}from '../src/utils/sourceLinks.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...r})=>r);
test('ten independent page-backed ecology note fixes and one redundant wrong-volume archive with original row, source page and unchanged note inventory sealed',()=>{
 const raw=read('normalized_data/general_notes.csv');assert.equal(raw,read('public/general_notes.csv'));const active=rows(raw),live=rows(projectCRelativePointer12PriorCsv(raw)),prior=rows(projectGeneralNote11PriorCsv(raw)),M=new Map(live.map(z=>[z.record_id,z])),P=new Map(prior.map(z=>[z.record_id,z]));
 assert.equal(live.length,9426);assert.equal(prior.length,live.length+1);assert.equal(f.changes.length,10);
 const changes=new Map(f.changes.map(z=>[z.before.record_id,z.after]));assert.deepEqual(live,prior.filter(z=>z.record_id!==f.archive.before.record_id).map(z=>changes.get(z.record_id)||z));assert.deepEqual(projectGeneralNote11PriorMap(new Map(active.map(z=>[z.record_id,z]))),P);
 for(const z of f.changes){assert.deepEqual(M.get(z.after.record_id),z.after);assert.deepEqual(P.get(z.before.record_id),z.before);assert.deepEqual(Object.keys(z.before).filter(k=>z.before[k]!==z.after[k]),z.changedFields);for(const k of ['record_id','insect_id','note_type','year'])assert.equal(z.before[k],z.after[k]);assert.throws(()=>projectGeneralNote11PriorCsv(raw.replace(z.afterRaw,z.beforeRaw)));}
 assert(!M.has('note-999108'));assert.deepEqual(P.get('note-999108'),f.archive.before);assert.deepEqual(M.get('note-1002572-adult-season'),f.archive.retained);assert.equal(M.get('note-999109').page,'325');assert.equal(M.get('note-literature2-20261201-059').page,'122, 127, 130');assert.deepEqual(M.get('note-1002726-adult-season'),f.already_corrected_retained);assert.equal(getSourceLink('matsumoto-2024-chiba-aphids p. 122, 127, 130'),getSourceLink('matsumoto-2024-chiba-aphids p. 122'));assert.match(getSourceLink('matsumoto-2024-chiba-aphids p. 122, 127, 130'),/#page=2$/);
});
