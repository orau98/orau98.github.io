import {projectTamaderaPriorRaw} from './helpers/tamadera2025-21795-successor.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const host=path.join(ROOT,'normalized_data/hostplants.csv');
const ledger=path.join(ROOT,'data/source_audits/zukan2-zukan3-tamamushi-direct-2026-12-23.json');
const exact=(r,v)=>r&&Object.keys(r).filter(k=>k!=='__recordIndex').length===Object.keys(v).length&&Object.entries(v).every(([k,x])=>r[k]===x);
function audit(){let raw=fs.readFileSync(ledger);assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'65a2fafbf43cc24f0497dc7df63bb5fa90be9a71255a10d4231056a57f948ad1');let j=JSON.parse(raw);assert.deepEqual(j.counts,{modified:9,removed:7,added:0});assert.equal(j.changes.length,16);assert.equal(new Set(j.changes.map(x=>x.id)).size,16);return j}
const rows=()=>toObjects(parseCsv(projectTamaderaPriorRaw(fs.readFileSync(host,'utf8'),'hostplants.csv')));
function validate(rs,j){const by=new Map(rs.map(x=>[x.record_id,x]));assert.equal(by.size,rs.length);for(const c of j.changes){assert.ok(c.evidence&&c.before.record_id===c.id);if(c.after){assert.equal(c.after.record_id,c.id);assert.equal(c.before.insect_id,c.after.insect_id);assert.equal(c.before.reference,c.after.reference);assert.ok(exact(by.get(c.id),c.after),c.id)}else assert.ok(!by.has(c.id),c.id)}}
test('direct original corrections preserve exact evidence and both CSVs',()=>{const j=audit(),r=rows();validate(r,j);assert.deepEqual(fs.readFileSync(host),fs.readFileSync(path.join(ROOT,'public/hostplants.csv')));const b=new Map(r.map(x=>[x.record_id,x]));assert.equal(b.get('hostplant-901389').plant_name,'テリハハマボウ');assert.equal(b.get('hostplant-003127').plant_name,'テリハボク');assert.equal(b.get('hostplant-909201').plant_name,'アズキナシ');assert.equal(b.get('hostplant-909180').plant_part,'根');assert.equal(b.get('hostplant-909227').plant_name,'シデ類');assert.equal(b.get('hostplant-909211').plant_name,'エゾヒョウタンボク')});
test('each of the 16 corrections fails when reverted',()=>{const j=audit(),r=rows();for(const c of j.changes){let v=c.after?r.map(x=>x.record_id===c.id?c.before:x):[...r,c.before];assert.throws(()=>validate(v,j),{name:'AssertionError'},c.id)}});
