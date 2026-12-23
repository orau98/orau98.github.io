import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const file=path.join(root,'normalized_data/hostplants.csv');
const raw=fs.readFileSync(path.join(root,'data/source_audits/short-source-host-original-2026-12-23.json'));
const j=JSON.parse(raw),read=()=>toObjects(parseCsv(fs.readFileSync(file,'utf8')));
const later=JSON.parse(fs.readFileSync(path.join(root,'data/source_audits/nonfeeding-roles-direct-2026-12-23.json'),'utf8'));
const successor=later.changes.find(c=>c.id==='host-literature-recheck-20261125-007');
assert.ok(successor);
assert.deepEqual(successor.before,j.changes.find(c=>c.id===successor.id).after);
const exact=(r,v)=>r&&Object.keys(r).filter(k=>k!=='__recordIndex').length===Object.keys(v).length&&Object.entries(v).every(([k,x])=>r[k]===x);
function validate(rows) {
 const m=new Map(rows.map(r=>[r.record_id,r]));assert.equal(m.size,rows.length);
 for(const c of j.changes) {assert.ok(c.evidence);if(c.after){assert.ok(exact(m.get(c.id),c.id===successor.id?successor.after:c.after),c.id);for(const key of ['record_id','insect_id',...(c.id==='host-nov26-source-H595-momi'?[]:['reference'])])assert.equal(c.before[key],c.after[key]);}else assert.ok(!m.has(c.id),c.id);}
 for(const id of ['hostplant-007021','hostplant-007193','hostplant-004070','hostplant-913332','hostplant-004867'])assert.ok(m.has(id),id);
}
test('independent evidence is retained and false or over-specific original citations corrected',()=>{
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'fcab8c96ebe48ef66a7e3d338dc7f8fae1ec7a6cd50805a940d36d0a36c75f3a');
 assert.deepEqual(j.counts,{modified:11,removed:3});assert.equal(j.changes.length,14);assert.equal(new Set(j.changes.map(c=>c.id)).size,14);
 assert.deepEqual(fs.readFileSync(file),fs.readFileSync(path.join(root,'public/hostplants.csv')));validate(read());
});
test('each corrected or removed short-source row independently rejects the original error',()=>{
 const rows=read();for(const c of j.changes)assert.throws(()=>validate(c.after?rows.map(x=>x.record_id===c.id?c.before:x):[...rows,c.before]),{name:'AssertionError'},c.id);
});
