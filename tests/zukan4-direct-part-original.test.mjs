import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const host=path.join(ROOT,'normalized_data/hostplants.csv');
const ledger=path.join(ROOT,'data/source_audits/zukan4-direct-part-original-2026-12-23.json');
const exact=(r,v)=>r&&Object.keys(r).filter(k=>k!=='__recordIndex').length===Object.keys(v).length&&Object.entries(v).every(([k,x])=>r[k]===x);
function audit(){let raw=fs.readFileSync(ledger);assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'159c808093405dd2ef24328b8e2fd19273297a5e2931797c4d5943f0b6cbbfe2');let j=JSON.parse(raw);assert.deepEqual(j.counts,{modified:319,removed:0,added:0});assert.equal(j.changes.length,319);assert.equal(new Set(j.changes.map(x=>x.id)).size,319);return j}
const rows=()=>toObjects(parseCsv(fs.readFileSync(host,'utf8')));
function validate(rs,j){const by=new Map(rs.map(x=>[x.record_id,x]));assert.equal(by.size,rs.length);for(const c of j.changes){assert.ok(c.evidence);assert.ok(exact(by.get(c.id),c.after),c.id);for(const k of ['record_id','reference','insect_id','plant_name','plant_family','observation_type','life_stage'])assert.equal(c.before[k],c.after[k],c.id+' '+k)}}
test('original moth guide IV part details keep source and observation class unchanged',()=>{const j=audit(),r=rows();validate(r,j);assert.deepEqual(fs.readFileSync(host),fs.readFileSync(path.join(ROOT,'public/hostplants.csv')));const b=new Map(r.map(x=>[x.record_id,x]));const row=n=>b.get('hostplant-ZUKAN4-P086155-'+n.toString().padStart(4,'0'));assert.equal(row(159).plant_part,'葉の虫こぶ');assert.equal(row(260).plant_part,'材・枝');assert.match(row(365).notes,/日本.*未確定/);assert.match(row(388).notes,/葉表.*葉裏は誤り/);for(const n of [78,80,181,182,335,372])assert.equal(row(n).plant_part,'')});
test('each exact original correction is individually required',()=>{const j=audit(),r=rows();for(const c of j.changes){const v=r.map(x=>x.record_id===c.id?c.before:x);assert.throws(()=>validate(v,j),{name:'AssertionError'},c.id)}});
