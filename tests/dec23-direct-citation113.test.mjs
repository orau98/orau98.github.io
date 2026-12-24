import {projectHirano2014Leaf6Row} from './helpers/hirano2014-leaf6-successor.mjs';
import {projectHostRole13Row} from './helpers/host-role13-successor.mjs';
import {projectSaurisRow} from './helpers/sugi-sauris5-successor.mjs';
import {projectJhj154MyricaPriorRows} from './helpers/jhj154-myrica-successor.mjs';
import {projectJhj40Predecessor} from './helpers/jhj40-successor.mjs';
import {projectJhj16Predecessor} from './helpers/jhj16-successor.mjs';
import {projectJhj22Predecessor} from './helpers/jhj22-successor.mjs';
import {projectPages126Record} from './helpers/pages126-successor.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getSourceLink,getReferenceMetaList} from '../src/utils/sourceLinks.js';
import {projectCondition8} from './helpers/condition8-successor.mjs';
const bytes=fs.readFileSync(new URL('../data/source_audits/dec23-direct-citation113-2026-12-23.json',import.meta.url));
const {direct,rekeys}=JSON.parse(bytes);
const read=p=>toObjects(parseCsv(fs.readFileSync(new URL(p,import.meta.url),'utf8'))).map(({__recordIndex,...r})=>r);
const split=s=>String(s||'').split(/[;；]/).map(x=>x.trim()).filter(Boolean);
function checkDirect(d,row,link=getSourceLink){
 row=projectPages126Record(row,link);
 assert.deepEqual(row,d.row,d.row.record_id);
 assert.ok(split(row.reference).includes(d.atom));
 assert.equal(link(d.atom),d.after,d.row.record_id);
 assert.ok(getReferenceMetaList(row.reference).some(x=>x.link===d.after));
}
function checkRekey(d,row,link=getSourceLink){
 assert.deepEqual(row,d.after,d.after.record_id);
 assert.deepEqual({...d.before,reference:d.after.reference},d.after);
 const aa=split(d.before.reference),bb=split(d.after.reference);
 assert.equal(aa.length,bb.length);
 const added=bb.filter(x=>!aa.includes(x));
 assert.equal(added.length,1);
 assert.equal(link(added[0]),d.url);
 assert.ok(getReferenceMetaList(row.reference).some(x=>x.link===d.url));
}
test('113 original-source references are sealed, exact and reference-only',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'e697ecda5efe9b8c40745e889108640fd07f0aec14e9c0a5da361478b8ae4ded');
 assert.equal(direct.length,110);
 assert.equal(rekeys.length,3);
 assert.equal(new Set(direct.map(r=>r.row.record_id+'\u0000'+r.atom)).size,110);
 assert.equal(new Set(rekeys.map(r=>r.after.record_id)).size,3);
 const maps={};
 for(const t of ['hostplants','general_notes']){
 const rows=read('../normalized_data/'+t+'.csv');
 assert.deepEqual(rows,read('../public/'+t+'.csv'));
 const prior=t==='hostplants'?projectCondition8(projectJhj154MyricaPriorRows(rows.map(projectHirano2014Leaf6Row)).map(projectJhj40Predecessor).map(projectJhj16Predecessor).map(projectJhj22Predecessor).map(projectSaurisRow).map(projectHostRole13Row),'citation113'):rows;
 maps[t]=new Map(prior.map(r=>[r.record_id,r]));assert.equal(maps[t].size,rows.length+(t==='hostplants'?1:0));
 }
 for(const d of direct){const row=maps[d.table].get(d.row.record_id);checkDirect(d,row);assert.throws(()=>checkDirect(d,row,a=>a===d.atom?d.before:getSourceLink(a)));assert.throws(()=>checkDirect(d,{...row,[Object.hasOwn(row,'notes')?'notes':'content']:(row.notes||row.content||'')+'altered'}));}
 for(const d of rekeys){const row=maps[d.table].get(d.after.record_id);checkRekey(d,row);assert.throws(()=>checkRekey(d,d.before));const added=split(d.after.reference).find(a=>!split(d.before.reference).includes(a));assert.throws(()=>checkRekey(d,row,a=>a===added?null:getSourceLink(a)));}
});
