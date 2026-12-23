import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getSourceLink,getReferenceMetaList} from '../src/utils/sourceLinks.js';
const bytes=fs.readFileSync(new URL('../data/source_audits/dec23-source-link55-2026-12-23.json',import.meta.url));
const {direct}=JSON.parse(bytes);
const read=p=>toObjects(parseCsv(fs.readFileSync(new URL(p,import.meta.url),'utf8'))).map(({__recordIndex,...r})=>r);
const split=s=>String(s||'').split(/[;；]/).map(x=>x.trim()).filter(Boolean);
function check(d,row,link=getSourceLink){
 assert.deepEqual(row,d.row,d.row.record_id);
 assert.ok(split(row.reference).includes(d.atom),d.row.record_id);
 assert.equal(link(d.atom),d.after,d.row.record_id);
 assert.ok(getReferenceMetaList(row.reference).some(x=>x.link===d.after),d.row.record_id);
}
test('55 original source links, exact rows and mirrors',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'043f43539d950178b115cf691e695f85be921cf547fdfd6af7cad98ca56825d0');
 assert.equal(direct.length,55);assert.equal(new Set(direct.map(x=>x.row.record_id)).size,55);
 const rows=read('../normalized_data/hostplants.csv'); assert.deepEqual(rows,read('../public/hostplants.csv'));
 const map=new Map(rows.map(r=>[r.record_id,r]));assert.equal(map.size,rows.length);
 for(const d of direct){assert.equal(d.table,'hostplants');const row=map.get(d.row.record_id);check(d,row);assert.throws(()=>check(d,row,a=>a===d.atom?d.before:getSourceLink(a)));assert.throws(()=>check(d,{...row,notes:row.notes+'altered'}));}
});
