import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const host=path.join(ROOT,'normalized_data/hostplants.csv');
const ledger=path.join(ROOT,'data/source_audits/jinbo-yanagita-1982-direct-2026-12-23.json');
const exact=(r,v)=>r&&Object.keys(r).filter(k=>k!=='__recordIndex').length===Object.keys(v).length&&Object.entries(v).every(([k,x])=>r[k]===x);
function audit(){let raw=fs.readFileSync(ledger);assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'5a064303c74c7652c936ba7e0890d605e880b2df126067110dfac033639ba56b');let j=JSON.parse(raw);assert.deepEqual(j.counts,{modified:7,removed:0,added:1});assert.equal(j.changes.length,8);assert.equal(new Set(j.changes.map(x=>x.id)).size,8);return j}
const rows=()=>toObjects(parseCsv(fs.readFileSync(host,'utf8')));
function validate(rs,j){const by=new Map(rs.map(x=>[x.record_id,x]));assert.equal(by.size,rs.length);for(const c of j.changes){assert.ok(c.evidence);assert.ok(exact(by.get(c.id),c.after),c.id)}}
test('Norikura primary text distinguishes adult records and two larval species',()=>{const j=audit(),r=rows();validate(r,j);assert.deepEqual(fs.readFileSync(host),fs.readFileSync(path.join(ROOT,'public/hostplants.csv')));assert.equal(r.filter(x=>x.insect_id==='species-4238'&&x.reference==='神保一義・柳田慶浩 (1982)').length,6);assert.equal(r.filter(x=>x.insect_id==='species-3541'&&x.reference==='神保一義・柳田慶浩 (1982)').length,0)});
test('each exact corrected or new field record fails when reverted',()=>{const j=audit(),r=rows();for(const c of j.changes){let v=c.before?r.map(x=>x.record_id===c.id?c.before:x):r.filter(x=>x.record_id!==c.id);assert.throws(()=>validate(v,j),{name:'AssertionError'},c.id)}});
