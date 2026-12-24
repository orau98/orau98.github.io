import {projectStdIIAdjacent12PriorCsv} from './helpers/stdII-adjacent12-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';import {stdIIIAdjacent12Fixture as f,projectStdIIIAdjacent12PriorCsv} from './helpers/stdIII-adjacent12-successor.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z);
test('twelve demonstrably misplaced Standard III host records archived, twelve exact original account counterparts and all other raw rows protected',()=>{
 const raw=read('normalized_data/hostplants.csv');assert.equal(raw,read('public/hostplants.csv'));const oldRaw=projectStdIIIAdjacent12PriorCsv(raw),live=rows(projectStdIIAdjacent12PriorCsv(raw)),prior=rows(oldRaw),removed=new Set(f.candidates.map(z=>z.before.record_id)),before=new Map(prior.map(z=>[z.record_id,z])),after=new Map(live.map(z=>[z.record_id,z]));
 assert.equal(removed.size,12);assert.equal(prior.length,22045);assert.equal(live.length,22033);assert.deepEqual(live,prior.filter(z=>!removed.has(z.record_id)));
 for(const z of f.candidates){assert.deepEqual(before.get(z.before.record_id),z.before);assert(!after.has(z.before.record_id));assert.equal(z.before.reference,'日本産蛾類標準図鑑3');assert(oldRaw.includes(z.original_text));for(const k of z.retained){assert.deepEqual(after.get(k.record_id),k);assert.notEqual(k.insect_id,z.before.insect_id);assert.equal(k.reference,z.before.reference)}assert(!raw.includes(z.original_text));assert.throws(()=>projectStdIIIAdjacent12PriorCsv(raw+z.original_text));}
 for(const z of f.retained_target_records)assert.deepEqual(after.get(z.record_id),z);
});
