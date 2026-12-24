import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Papa from 'papaparse';
import {projectPage134Raw} from './helpers/standard-moth-note-page134-successor.mjs';
import {projectPage140Map,projectPage140Raw} from './helpers/standard-moth-note-page140-successor.mjs';
const f=JSON.parse(fs.readFileSync(new URL('../data/source_audits/standard-moth-note-page140-original-2026-12-24.json',import.meta.url)));
const raw=fs.readFileSync(new URL('../normalized_data/general_notes.csv',import.meta.url));
const parse=b=>{const data=Papa.parse(b.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(data.errors,[]);return new Map(data.data.map(r=>[r.record_id,r]));};
test('original image verified 140 page-only note changes; mirror and entire predecessor exact',()=>{
 assert.deepEqual(raw,fs.readFileSync(new URL('../public/general_notes.csv',import.meta.url)));
 const live=parse(projectPage134Raw(raw)),prior=parse(projectPage140Raw(raw));assert.equal(live.size,prior.size);
 assert.deepEqual(projectPage140Map(parse(raw)),prior);assert.equal(f.rows.reduce((n,z)=>n+z.changedFields.length,0),140);
 for(const z of f.rows){assert.deepEqual(live.get(z.after.record_id),z.after);assert.deepEqual(prior.get(z.before.record_id),z.before);assert.match(z.sourceImageSHA256,/^[a-f0-9]{64}$/);assert.ok(z.basis);assert.deepEqual(z.changedFields,['page']);assert.equal(z.before.page,'');assert.equal(z.after.page,z.printedPage);}
 for(const z of f.rows){const bad=new Map(parse(raw));bad.set(z.after.record_id,{...z.after,content:z.after.content+'。'});assert.throws(()=>projectPage140Map(bad));}
});
