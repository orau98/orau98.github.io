import {projectJhj154Rubus1PriorRows} from './helpers/jhj154-rubus1-successor.mjs';
import {projectHostRole13Row} from './helpers/host-role13-successor.mjs';
import {projectJhj154MyricaPriorRows} from './helpers/jhj154-myrica-successor.mjs';
import {projectJhj40Predecessor} from './helpers/jhj40-successor.mjs';
import {projectJhj16Predecessor} from './helpers/jhj16-successor.mjs';
import {projectJhj22Predecessor} from './helpers/jhj22-successor.mjs';
import {projectCondition4} from './helpers/condition4-successor.mjs';
import {projectPreyResidual9} from './helpers/prey-residual9-successor.mjs';
import {projectPages126Rows} from './helpers/pages126-successor.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getSourceLink,getReferenceMetaList} from '../src/utils/sourceLinks.js';
import {projectToPriorJhj208} from './helpers/nonplant-data11-successor.mjs';
import {projectCondition8} from './helpers/condition8-successor.mjs';
const ledgerBytes=fs.readFileSync(new URL('../data/source_audits/dec23-jhj-exact208-2026-12-23.json',import.meta.url));
const {direct,rekeys}=JSON.parse(ledgerBytes);
const sha='2a556dfeacbaccfb78b8a2c26e479a79637c726740ec71bbd60fabeeefd6b7b5';
const read=name=>toObjects(parseCsv(fs.readFileSync(new URL(name,import.meta.url),'utf8'))).map(({__recordIndex,...r})=>r);
const atoms=v=>String(v||'').split(/[;；]/).map(x=>x.trim()).filter(Boolean);
function verify(rows,getLink=getSourceLink){
  rows=projectJhj154Rubus1PriorRows(rows);
  rows=projectCondition4(projectJhj154MyricaPriorRows(rows.map(projectHostRole13Row)).map(projectJhj40Predecessor).map(projectJhj16Predecessor).map(r=>r.record_id==='hostplant-905950'?r:projectJhj22Predecessor(r)),'jhj208');
  rows=projectPages126Rows(rows,getLink);
  rows=projectToPriorJhj208(projectCondition8(rows,'jhj208'));
  const byId=new Map(rows.map(r=>[r.record_id,r]));
  assert.equal(byId.size,rows.length);
  for(const d of direct){
    assert.deepEqual(projectPreyResidual9(byId.get(d.row.record_id),d.row,'jhj208'),d.row,d.row.record_id);
    assert.ok(atoms(d.row.reference).includes(d.atom));
    assert.equal(getLink(d.atom),d.after,d.row.record_id+' '+d.atom);
    assert.ok(getReferenceMetaList(d.row.reference).some(m=>m.link===d.after));
  }
  for(const {before,after,url} of rekeys){
    assert.deepEqual(projectPreyResidual9(byId.get(after.record_id),after,'jhj208'),after,after.record_id);
    assert.deepEqual({...before,reference:after.reference},after);
    const a=atoms(before.reference),b=atoms(after.reference);
    assert.equal(a.length,b.length);
    const added=b.filter(x=>!a.includes(x));assert.equal(added.length,1);
    assert.equal(getLink(added[0]),url,after.record_id);
    assert.ok(getReferenceMetaList(after.reference).some(m=>m.link===url));
  }
}
test('sealed primary-page ledger preserves row-specific attribution for 208 citations',()=>{
  assert.equal(createHash('sha256').update(ledgerBytes).digest('hex'),sha);
  assert.equal(direct.length,146);assert.equal(rekeys.length,62);
  assert.equal(new Set(direct.map(d=>d.row.record_id+'\u0000'+d.atom)).size,146);
  assert.equal(new Set(rekeys.map(r=>r.after.record_id)).size,62);
  const rows=read('../normalized_data/hostplants.csv');assert.deepEqual(rows,read('../public/hostplants.csv'));verify(rows);
});
test('each individually reverted rekey or direct source URL is detected',()=>{
  const rows=read('../normalized_data/hostplants.csv');const index=new Map(rows.map((r,i)=>[r.record_id,i]));
  for(const {before,after} of rekeys){const i=index.get(after.record_id),r=rows[i];rows[i]=before;assert.throws(()=>verify(rows),undefined,after.record_id);rows[i]=r;}
  for(const d of direct)assert.throws(()=>verify(rows,x=>x===d.atom?d.before:getSourceLink(x)),undefined,d.atom);
});
