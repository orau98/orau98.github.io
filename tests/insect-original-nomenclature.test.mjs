import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const inp=path.join(root,'normalized_data/insects.csv');
const ledgerRaw=fs.readFileSync(path.join(root,'data/source_audits/insect-original-nomenclature-2026-12-23.json'));
const ledger=JSON.parse(ledgerRaw);
const exact=(r,v)=>r&&Object.keys(r).filter(k=>k!=='__recordIndex').length===Object.keys(v).length&&Object.entries(v).every(([k,x])=>r[k]===x);
function validate(rs) {
 const m=new Map(rs.map(r=>[r.insect_id,r]));
 assert.equal(m.size,rs.length);
 for(const c of ledger.changes){assert.ok(c.evidence.includes('https://'));assert.ok(exact(m.get(c.id),c.after),c.id);for(const k of Object.keys(c.before)){if(!['author','year','species','scientific_name','subgenus','genus'].includes(k))assert.equal(c.before[k],c.after[k],c.id+' '+k)}}
}
test('twenty-four verified original nomenclatural corrections preserve IDs and unrelated fields',()=>{
 assert.equal(crypto.createHash('sha256').update(ledgerRaw).digest('hex'),'9772fd2e17e59e30a65b845fd064448f54817e3b0c24484390914865dd3c836e');
 assert.deepEqual(ledger.counts,{modified:24});assert.equal(new Set(ledger.changes.map(c=>c.id)).size,24);
 let r=toObjects(parseCsv(fs.readFileSync(inp,'utf8')));validate(r);
 assert.deepEqual(fs.readFileSync(inp),fs.readFileSync(path.join(root,'public/insects.csv')));
});
test('each primary-source spelling or attribution correction is individually required',()=>{
 const r=toObjects(parseCsv(fs.readFileSync(inp,'utf8')));
 for(const c of ledger.changes)assert.throws(()=>validate(r.map(x=>x.insect_id===c.id?c.before:x)),{name:'AssertionError'},c.id);
});
