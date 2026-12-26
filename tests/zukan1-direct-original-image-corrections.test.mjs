import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv, toObjects } from '../scripts/lib/csvQuality.mjs';
import {projectLater40PriorRaw} from './helpers/twenty-third-source-additions-successor.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOST = path.join(ROOT,'normalized_data/hostplants.csv');
const LEDGER = path.join(ROOT,'data/source_audits/zukan1-direct-original-image-corrections-2026-12-23.json');
const SOURCE = '日本産蛾類標準図鑑1';
const rows = () => toObjects(parseCsv(projectLater40PriorRaw(fs.readFileSync(HOST),'hostplants').toString('utf8')));
const key = r=>[r.insect_id,r.plant_name,r.life_stage,r.plant_part,r.reference].join('\0');
const counts=rs=>{const m=new Map();for(const r of rs)m.set(key(r),(m.get(key(r))||0)+1);return m;};
const exact = (r,shape)=>shape===null?r===undefined:r!==undefined&&Object.keys(r).filter(k=>k!=='__recordIndex').length===Object.keys(shape).length&&Object.entries(shape).every(([k,v])=>r[k]===v);
function readLedger(){
 const raw=fs.readFileSync(LEDGER);
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'d6b9b54e6219b0f7c2cb95cd2935b6ddd42a2ca1af6a2cb7c86d70674470a30b');
 const j=JSON.parse(raw);
 assert.deepEqual(j.counts,{modified:126,removed:64,added:1,net:-63});
 assert.equal(j.changes.length,191);
 assert.equal(new Set(j.changes.map(c=>c.id)).size,191);
 assert.ok(j.changes.every(({id,before,after,evidence})=>evidence&&(before||after)&&(!before||before.reference===SOURCE&&before.record_id===id)&&(!after||after.reference===SOURCE&&after.record_id===id)));
 return j;
}
// The later, separately sealed audit removes 131 disjoint source rows.
// Validate each successor postimage before reconstructing the former snapshot.
function restorePriorSnapshot(rs, prior) {
 const raw=fs.readFileSync(path.join(ROOT,'data/source_audits/zukan1-nonnumeric-direct-original-2026-12-23.json'));
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'26579b3716c610dac333d04038183409863122640461e31fe1dfde20049a0a38');
 const j=JSON.parse(raw);
 assert.deepEqual(j.counts,{modified:38,removed:131,added:0,net:-131});
 assert.equal(j.changes.length,169);
 assert.equal(new Set(j.changes.map(c=>c.id)).size,169);
 const priorIds=new Set(prior.changes.map(c=>c.id));
 assert.ok(j.changes.every(c=>!priorIds.has(c.id)&&c.before.reference===SOURCE&&(!c.after||c.after.reference===SOURCE)));
 validate(rs,j);
 const map=new Map(j.changes.map(c=>[c.id,c]));
 const restored=rs.map(r=>map.has(r.record_id)?map.get(r.record_id).before:r);
 restored.push(...j.changes.filter(c=>!c.after).map(c=>c.before));
 assert.equal(restored.length-rs.length,131);
 return restored;
}
function validate(rs,j){
 const by=new Map(rs.map(r=>[r.record_id,r]));
 assert.equal(by.size,rs.length);
 assert.ok(j.changes.every(({id,after})=>exact(by.get(id),after)));
}
test('I-volume direct image corrections are exact, bounded, and keep independent records',()=>{
 const j=readLedger(),actual=rows();validate(actual,j);const r=restorePriorSnapshot(actual,j);validate(r,j);
 assert.deepEqual(fs.readFileSync(HOST),fs.readFileSync(path.join(ROOT,'public/hostplants.csv')));
 const by=new Map(r.map(row=>[row.record_id,row])),changeById=new Map(j.changes.map(c=>[c.id,c]));
 const before=r.flatMap(row=>changeById.has(row.record_id)?(changeById.get(row.record_id).before?[changeById.get(row.record_id).before]:[]):[row]);
 before.push(...j.changes.filter(c=>c.before&&!c.after).map(c=>c.before));
 assert.equal(before.length-r.length,63);
 assert.equal(r.filter(x=>x.reference===SOURCE).length,2316);
 assert.equal(before.filter(x=>x.reference===SOURCE).length,2379);
 assert.deepEqual(r.filter(x=>x.reference!==SOURCE),before.filter(x=>x.reference!==SOURCE));
 const old=counts(before);
 for(const [k,v] of counts(r))assert.ok(v<=Math.max(1,old.get(k)||0),k);
 for (const [id,part] of [['hostplant-001063','樹皮'],['hostplant-001064','枯れ葉'],['hostplant-001404','果実'],['hostplant-001678','球果'],['hostplant-001724','花・果実']]) assert.equal(by.get(id)?.plant_part,part);
 assert.equal(by.get('hostplant-001482')?.plant_name,'ウド');
 assert.equal(by.get('hostplant-001453')?.plant_family,'キツネノマゴ科');
 assert.equal(by.get('hostplant-001453')?.plant_name,'コダチスズムシソウ');
 assert.equal(by.get('hostplant-001453')?.plant_part,'');
 assert.ok(!by.has('hostplant-002067'));assert.equal(by.get('hostplant-002068')?.plant_name,'アカシデ');
 assert.equal(by.get('host-zukan1-recheck-20261223-3608-enju')?.observation_type,'国外');
});
test('each single source correction reversion fails the exact ledger',()=>{
 const j=readLedger(),r=rows();
 for(const {id,before} of j.changes){
  const a=r.filter(x=>x.record_id!==id);if(before)a.push(before);
  assert.throws(()=>validate(a,j),{name:'AssertionError'},id);
 }
});
