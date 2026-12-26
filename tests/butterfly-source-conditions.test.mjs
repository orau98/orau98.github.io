import { beforeAdultEcologyRaw } from './helpers/adult-ecology-history.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
const raw=fs.readFileSync(new URL('../normalized_data/hostplants.csv',import.meta.url));
const rows=toObjects(parseCsv(beforeAdultEcologyRaw(raw, 'hostplants').toString('utf8')));
const bytes=fs.readFileSync(new URL('../data/source_audits/butterfly-source-conditions-2026-12-23.json',import.meta.url));
assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),'36b8ae714bc8b42f53d29ff86d1e234b5e401df69d272b79db4e920eb2a871bb');
const ledger=JSON.parse(bytes);
assert.equal(ledger.base_commit,'94e377717dbf4d17611cb8a251c735e066021e44');
assert.deepEqual(ledger.counts,{modified:128,removed:0});
assert.equal(ledger.changes.length,128);assert.equal(new Set(ledger.changes.map(c=>c.id)).size,128);
const exact=(row,value)=>row&&Object.keys(row).filter(k=>k!=='__recordIndex').length===Object.keys(value).length&&Object.entries(value).every(([k,v])=>row[k]===v);
function validate(list){
 const m=new Map(list.map(x=>[x.record_id,x]));assert.equal(m.size,list.length);
 for(const c of ledger.changes){
  assert.equal(c.id,c.before.record_id);assert.equal(c.id,c.after.record_id);
  assert.notDeepEqual(c.before,c.after);assert.ok(c.evidence);assert.ok(exact(m.get(c.id),c.after),c.id);
  if(c.category==='wrong species attribution / adult flower visit')assert.deepEqual([c.after.plant_part,c.after.life_stage],['花','成虫']);
 }
}
test('all 128 source corrections match their immutable ledger and public mirror',()=>{validate(rows);assert.deepEqual(raw,fs.readFileSync(new URL('../public/hostplants.csv',import.meta.url)));});
test('reverting any source correction fails closed',()=>{for(const c of ledger.changes)assert.throws(()=>validate(rows.map(row=>row.record_id===c.id?c.before:row)),{name:'AssertionError'},c.id);});
