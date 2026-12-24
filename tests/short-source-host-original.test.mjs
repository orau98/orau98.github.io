import {projectJhj40Predecessor} from './helpers/jhj40-successor.mjs';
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
const citationRaw=fs.readFileSync(path.join(root,'data/source_audits/dec23-direct-citation113-2026-12-23.json'));
assert.equal(crypto.createHash('sha256').update(citationRaw).digest('hex'),'e697ecda5efe9b8c40745e889108640fd07f0aec14e9c0a5da361478b8ae4ded');
const citationRekeys=JSON.parse(citationRaw).rekeys.filter(c=>c.after.record_id==='hostplant-901287');
assert.equal(citationRekeys.length,1);
const [citation]=citationRekeys;
const citationPredecessor=j.changes.find(c=>c.id==='hostplant-901287').after;
assert.equal(citation.table,'hostplants');
assert.equal(citationPredecessor.reference,'日本産蛾類標準図鑑2; 杉繁郎 (1991) 蛾類通信161:180-181');
assert.deepEqual(citation.before,citationPredecessor);
assert.deepEqual(citation.after,{...citationPredecessor,reference:'日本産蛾類標準図鑑2; ga-tsushin-161-p180-sugi-1991'});
assert.equal(citation.url,'https://publ.moth.jp/tsushin/151-200/jhj161.pdf#page=4');
const exact=(r,v)=>r&&Object.keys(r).filter(k=>k!=='__recordIndex').length===Object.keys(v).length&&Object.entries(v).every(([k,x])=>r[k]===x);
function validate(rows) {
 const m=new Map(rows.map(r=>[r.record_id,projectJhj40Predecessor(r)]));assert.equal(m.size,rows.length);
 for(const c of j.changes) {assert.ok(c.evidence);if(c.after){assert.ok(exact(m.get(c.id),c.id===successor.id?successor.after:c.id===citation.after.record_id?citation.after:c.after),c.id);for(const key of ['record_id','insect_id',...(c.id==='host-nov26-source-H595-momi'?[]:['reference'])])assert.equal(c.before[key],c.after[key]);}else assert.ok(!m.has(c.id),c.id);}
 for(const id of ['hostplant-007021','hostplant-007193','hostplant-004070','hostplant-913332','hostplant-004867'])assert.ok(m.has(id),id);
}
test('independent evidence is retained and false or over-specific original citations corrected',()=>{
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'fcab8c96ebe48ef66a7e3d338dc7f8fae1ec7a6cd50805a940d36d0a36c75f3a');
 assert.deepEqual(j.counts,{modified:11,removed:3});assert.equal(j.changes.length,14);assert.equal(new Set(j.changes.map(c=>c.id)).size,14);
 assert.deepEqual(fs.readFileSync(file),fs.readFileSync(path.join(root,'public/hostplants.csv')));validate(read());
});
test('each corrected or removed short-source row independently rejects the original error',()=>{
 const rows=read();for(const c of j.changes)assert.throws(()=>validate(c.after?rows.map(x=>x.record_id===c.id?c.before:x):[...rows,c.before]),{name:'AssertionError'},c.id);
 // The citation-only successor is also required, not merely its older corrected biological fields.
 assert.throws(()=>validate(rows.map(x=>x.record_id===citation.after.record_id?citation.before:x)),{name:'AssertionError'},citation.after.record_id);
 for(const key of Object.keys(citation.after))assert.throws(()=>validate(rows.map(x=>x.record_id===citation.after.record_id?{...x,[key]:`${x[key]} altered`}:x)),{name:'AssertionError'},key);
});
