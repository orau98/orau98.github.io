import {projectSugiSaurisPriorNotesMap} from './helpers/sugi-sauris5-successor.mjs';
import {projectPage60Raw} from './helpers/standard-moth-note-page60-successor.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Papa from 'papaparse';
import {projectText5Map,projectText5Raw} from './helpers/standard-moth-note-text5-successor.mjs';
const f=JSON.parse(fs.readFileSync(new URL('../data/source_audits/standard-moth-note-text5-original-2026-12-24.json',import.meta.url)));
const raw=fs.readFileSync(new URL('../normalized_data/general_notes.csv',import.meta.url));
const parse=b=>{const data=Papa.parse(b.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(data.errors,[]);return new Map(data.data.map(r=>[r.record_id,r]));};
test('original image verified five note bodies and exactly three original pages; mirror and entire predecessor exact',()=>{
 assert.deepEqual(raw,fs.readFileSync(new URL('../public/general_notes.csv',import.meta.url)));
 const live=parse(raw),asText5=parse(projectPage60Raw(raw)),prior=parse(projectText5Raw(raw));assert.equal(projectSugiSaurisPriorNotesMap(live).size,prior.size+5);assert.equal(asText5.size,prior.size);
 assert.deepEqual(projectText5Map(live),prior);assert.equal(f.rows.reduce((n,z)=>n+z.changedFields.length,0),8);
 for(const z of f.rows){assert.deepEqual(asText5.get(z.after.record_id),z.after);assert.deepEqual(prior.get(z.before.record_id),z.before);assert.match(z.sourceImageSHA256,/^[a-f0-9]{64}$/);assert.ok(z.basis);}
 for(const z of f.rows){const bad=new Map(live);bad.set(z.after.record_id,{...z.after,content:z.after.content+'。'});assert.throws(()=>projectText5Map(bad));}
});
