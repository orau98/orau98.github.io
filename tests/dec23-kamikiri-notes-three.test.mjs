import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
const bytes=fs.readFileSync('data/source_audits/dec23-kamikiri-notes-three-2026-12-23.json'),fixture=JSON.parse(bytes),actual=fs.readFileSync('normalized_data/general_notes.csv');
const rows=toObjects(parseCsv(actual.toString('utf8'))).map(({__recordIndex,...r})=>r);
function verify(list){const ix=new Map(list.map(r=>[r.record_id,r]));assert.equal(ix.size,list.length);for(const x of fixture){assert.deepEqual(ix.get(x.after.record_id),x.after);assert.deepEqual(Object.keys(x.before).filter(k=>x.before[k]!==x.after[k]),['content']);}}
test('three literal original longhorn ecology corrections exact notes and mirrors',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'c0cd95f358fed92fe29c9383cc9ae033a8eb5af2994f994813222b50a4a66a2d');assert.equal(fixture.length,3);assert.deepEqual(actual,fs.readFileSync('public/general_notes.csv'));verify(rows);
});
test('wrong living versus dead wood and forest versus tree wording cannot regress',()=>{
 for(const x of fixture){assert.throws(()=>verify(rows.map(r=>r.record_id===x.after.record_id?x.before:r)));for(const [k,v] of Object.entries(x.after))assert.throws(()=>verify(rows.map(r=>r.record_id===x.after.record_id?{...r,[k]:v+'-tampered'}:r)));}
});
