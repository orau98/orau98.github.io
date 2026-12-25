import {projectSource7PriorRaw} from "./helpers/source7-production-successor.mjs";
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Papa from 'papaparse';
import {projectLonghornPage3Map,projectLonghornPage3Raw} from './helpers/longhorn-page-batch3-successor.mjs';
const f=JSON.parse(fs.readFileSync(new URL('../data/source_audits/longhorn-page-batch3-original-2026-12-24.json',import.meta.url)));
const raw=fs.readFileSync(new URL('../normalized_data/general_notes.csv',import.meta.url));
const parse=b=>{const data=Papa.parse(b.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(data.errors,[]);return new Map(data.data.map(r=>[r.record_id,r]));};
test('original image verified 107 page-only note changes; mirror and entire predecessor exact',()=>{
 assert.deepEqual(raw,fs.readFileSync(new URL('../public/general_notes.csv',import.meta.url)));
 const live=parse(projectSource7PriorRaw(raw,'general_notes.csv')),prior=parse(projectLonghornPage3Raw(raw));assert.equal(live.size,prior.size);
 assert.deepEqual(projectLonghornPage3Map(live),prior);assert.equal(f.rows.reduce((n,z)=>n+z.changedFields.length,0),107);
 for(const z of f.rows){assert.deepEqual(live.get(z.after.record_id),z.after);assert.deepEqual(prior.get(z.before.record_id),z.before);assert.match(z.sourceImageSHA256,/^[a-f0-9]{64}$/);assert.ok(z.basis);assert.deepEqual(z.changedFields,['page']);assert.equal(z.before.page,'');assert.equal(z.after.page,z.printedPage);}
 for(const z of f.rows){const bad=new Map(live);bad.set(z.after.record_id,{...z.after,content:z.after.content+'。'});assert.throws(()=>projectLonghornPage3Map(bad));}
});

import {kamikiriNoteHistory} from '../scripts/lib/decemberNoteHistory.mjs';
test('historical longhorn replayer preserves all exact source-page successors and rejects mixed states',()=>{
 const live=parse(raw);const stage=kamikiriNoteHistory([...live.values()]);
 for(const z of f.rows){
   const id=z.after.record_id;
   assert.deepEqual(stage.approved.get(id),z.after);
   const rollback=new Map(live);rollback.set(id,z.before);
   assert.throws(()=>kamikiriNoteHistory([...rollback.values()]),/Longhorn page successor mismatch/);
 }
 const initial=JSON.parse(fs.readFileSync(new URL('../data/source_audits/longhorn-page-batch1-original-2026-12-24.json',import.meta.url)));
 const rollback=new Map(live);for(const z of initial.rows)rollback.set(z.before.record_id,z.before);
 assert.throws(()=>kamikiriNoteHistory([...rollback.values()]),/Longhorn page successor sequence mismatch/);
});
