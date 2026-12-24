import {projectPage104Predecessor} from './helpers/page104-successor.mjs';
import { projectExactCitationPredecessor } from '../scripts/lib/sayabaneSourceHistory.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const HOST=path.join(ROOT,'normalized_data/hostplants.csv');
const LEDGER=path.join(ROOT,'data/source_audits/sayabane-adult-feeding-original-2026-12-23.json');
const rows=()=>toObjects(parseCsv(fs.readFileSync(HOST,'utf8')));
const exact=(r,v)=>r&&Object.keys(r).filter(k=>k!=='__recordIndex').length===Object.keys(v).length&&Object.entries(v).every(([k,x])=>r[k]===x);
function audit(){
 const raw=fs.readFileSync(LEDGER);assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'d32de29b5ef85c95fd1989b53d51d0e97542c8bca691dbfc93bfacb3393e7577');
 const j=JSON.parse(raw);assert.deepEqual(j.counts,{modified:85,removed:0,added:0});
 assert.equal(j.changes.length,85);assert.equal(new Set(j.changes.map(c=>c.id)).size,85);
 assert.ok(j.changes.every(({id,before,after,evidence})=>evidence&&before.record_id===id&&after.record_id===id&&before.insect_id===after.insect_id&&before.plant_name===after.plant_name&&before.plant_family===after.plant_family&&before.reference===after.reference&&before.life_stage==='幼虫'&&after.life_stage!=='幼虫'));
 return j;
}
function validate(rs,j){
 const by=new Map(rs.map(r=>[r.record_id,r]));assert.equal(by.size,rs.length);
 for(const c of j.changes)assert.ok(exact(projectExactCitationPredecessor(projectPage104Predecessor(by.get(c.id))),c.after),c.id);
}
test('correct life stage only on direct Sayabane adult feeding or literature evidence',()=>{
 const j=audit(),r=rows();validate(r,j);assert.deepEqual(fs.readFileSync(HOST),fs.readFileSync(path.join(ROOT,'public/hostplants.csv')));
 const by=new Map(r.map(x=>[x.record_id,x]));const m=new Map(j.changes.map(x=>[x.id,x]));
 for(let n=909889;n<=909912;n++){let x=by.get('hostplant-'+n);assert.equal(x.life_stage,'成虫');assert.equal(x.plant_part,'葉');assert.equal(x.observation_type,'野外（国内）')}
 assert.equal(by.get('hostplant-909913').life_stage,'');
 for(let n of [909915,909917,909958,909874,909877])assert.equal(by.get('hostplant-'+n).observation_type,'飼育（国内）');
 for(let n of [909919,909925,909957,909959,909961])assert.equal(by.get('hostplant-'+n).observation_type,'野外（国内）');
 assert.equal(by.get('hostplant-909920').life_stage,'');
 for(const n of [...j.holds.reference_1_traces,...j.holds.reference_5_traces])assert.ok(!m.has('hostplant-'+n));
});
test('each of the 85 observation corrections is individually required',()=>{
 const j=audit(),r=rows();
 for(const {id,before} of j.changes){const a=r.map(x=>x.record_id===id?before:x);assert.throws(()=>validate(a,j),{name:'AssertionError'},id);}
});
