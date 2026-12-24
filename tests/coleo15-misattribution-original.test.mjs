import {projectJhj154PriorCsv} from './helpers/jhj154-erratum-successor.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {projectColeo15PriorCsv,coleo15Fixture as f} from './helpers/coleo15-successor.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const rows=s=>toObjects(parseCsv(s)).map(({__recordIndex,...r})=>r);
test('fifteen erroneous cited-source relationships archived with original text and valid evidence preserved',()=>{
 const raw=read('normalized_data/hostplants.csv');assert.equal(raw,read('public/hostplants.csv'));
 const prior=projectColeo15PriorCsv(raw),old=rows(prior),all=rows(projectJhj154PriorCsv(raw)),m=new Map(old.map(z=>[z.record_id,z])),n=new Map(all.map(z=>[z.record_id,z]));
 assert.equal(f.archived.length,15);assert.equal(all.length,old.length-15);
 const retired=new Set(f.archived.map(z=>z.retired.record_id));
 for(const z of f.archived){assert.deepEqual(m.get(z.retired.record_id),z.retired);assert(!n.has(z.retired.record_id));assert.equal(z.retired.reference,'日本産蛾類標準図鑑3');assert.match(z.source_image_sha256,/^[a-f0-9]{64}$/);assert.ok(z.basis);for(const v of [...z.retained_same_taxon_source_rows,...z.retained_adjacent_taxon_source_rows])assert.deepEqual(n.get(v.record_id),v);}
 assert.deepEqual(all,old.filter(z=>!retired.has(z.record_id)));
 assert.throws(()=>projectColeo15PriorCsv(prior));
 for(const z of f.archived)assert.throws(()=>projectColeo15PriorCsv(raw+z.original_text));
});
