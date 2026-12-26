import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {projectLater40PriorRaw} from './helpers/twenty-third-source-additions-successor.mjs';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const HOST=path.join(ROOT,'normalized_data/hostplants.csv');
const LEDGER=path.join(ROOT,'data/source_audits/zukan1-nonnumeric-direct-original-2026-12-23.json');
const SOURCE='日本産蛾類標準図鑑1';
const rows=()=>toObjects(parseCsv(projectLater40PriorRaw(fs.readFileSync(HOST),'hostplants').toString('utf8')));
const key=r=>[r.insect_id,r.plant_name,r.life_stage,r.plant_part,r.reference].join('\0');
const counts=rs=>{let m=new Map();for(const r of rs)m.set(key(r),(m.get(key(r))||0)+1);return m;};
const exact=(r,shape)=>shape===null?r===undefined:r!==undefined&&Object.keys(r).filter(k=>k!=='__recordIndex').length===Object.keys(shape).length&&Object.entries(shape).every(([k,v])=>r[k]===v);
function readLedger(){
 const raw=fs.readFileSync(LEDGER);
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'26579b3716c610dac333d04038183409863122640461e31fe1dfde20049a0a38');
 const j=JSON.parse(raw);
 assert.equal(j.base_commit,'eb8ec6b03023cea14ee0bcfe7ccccae3c88567ed');
 assert.deepEqual(j.counts,{modified:38,removed:131,added:0,net:-131});
 assert.equal(j.changes.length,169);
 assert.equal(new Set(j.changes.map(c=>c.id)).size,169);
 assert.ok(j.changes.every(({id,before,after,evidence})=>evidence&&before.reference===SOURCE&&before.record_id===id&&(!after||after.reference===SOURCE&&after.record_id===id)));
 const previous=JSON.parse(fs.readFileSync(path.join(ROOT,'data/source_audits/zukan1-direct-original-image-corrections-2026-12-23.json'),'utf8'));
 const historical=JSON.parse(fs.readFileSync(path.join(ROOT,'data/source_audits/japanese-standard-moth-guides-hostplant-integrity-2026-07-12.json'),'utf8'));
 const past=new Set([...previous.changes.map(c=>c.id),...historical.actions.map(c=>c.record_id)]);
 assert.ok(j.changes.every(c=>!past.has(c.id)));
 return j;
}
function validate(rs,j){
 const by=new Map(rs.map(r=>[r.record_id,r]));
 assert.equal(by.size,rs.length);
 for(const {id,after} of j.changes)assert.ok(exact(by.get(id),after),id);
}
test('non-numeric I-volume source corrections preserve direct record conditions and prior audit',()=>{
 const j=readLedger(),r=rows();
 validate(r,j);
 assert.deepEqual(fs.readFileSync(HOST),fs.readFileSync(path.join(ROOT,'public/hostplants.csv')));
 const map=new Map(j.changes.map(c=>[c.id,c]));
 const before=r.map(row=>map.has(row.record_id)?map.get(row.record_id).before:row);
 before.push(...j.changes.filter(c=>!c.after).map(c=>c.before));
 assert.equal(before.length-r.length,131);
 assert.equal(before.filter(x=>x.reference===SOURCE).length,2316);
 assert.equal(r.filter(x=>x.reference===SOURCE).length,2185);
 assert.deepEqual(before.filter(x=>x.reference!==SOURCE),r.filter(x=>x.reference!==SOURCE));
 const old=counts(before);for(const [k,v] of counts(r))assert.ok(v<=Math.max(1,old.get(k)||0),k);
 const by=new Map(r.map(c=>[c.record_id,c]));
 for(const n of ['0074','0075']){const c=by.get('host-B1B7-20251121002628-'+n);assert.equal(c.life_stage,'成虫');assert.equal(c.plant_part,'花');assert.equal(c.observation_type,'野外（国内）');}
 assert.equal(by.get('host-B1B7-20251121002628-0320').observation_type,'国外');
});
test('all 169 individual source corrections are independently required',()=>{
 const j=readLedger(),r=rows();
 for(const {id,before} of j.changes){
  const a=r.filter(x=>x.record_id!==id);a.push(before);
  assert.throws(()=>validate(a,j),{name:'AssertionError'},id);
 }
});
