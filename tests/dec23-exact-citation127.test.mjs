import {projectHostRole13Row} from './helpers/host-role13-successor.mjs';
import {jhj154Fixture} from './helpers/jhj154-erratum-successor.mjs';
import {projectJhj16Predecessor} from './helpers/jhj16-successor.mjs';
import {projectJhj22Predecessor} from './helpers/jhj22-successor.mjs';
import {projectCondition4Row} from './helpers/condition4-successor.mjs';
import {projectPreyResidual9} from './helpers/prey-residual9-successor.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getSourceLink,getReferenceMetaList} from '../src/utils/sourceLinks.js';
const ledgerUrl = new URL('../data/source_audits/dec23-exact-citation127-2026-12-23.json',import.meta.url);
const ledgerBytes=fs.readFileSync(ledgerUrl);
const changes=JSON.parse(ledgerBytes);
const expectedHash='2e431fd420ffe4b9085b4ea24fbe3ff2bbb53de3c1342ddd7624ecafc144045b';
const successor = {
  "before": {
    "record_id": "hostplant-906682",
    "insect_id": "species-0039",
    "plant_name": "アキタブキ",
    "plant_family": "キク科",
    "observation_type": "",
    "plant_part": "",
    "life_stage": "",
    "reference": "ga-tsushin-177-torikura-1994a p. 24",
    "notes": "アキタブキの根茎基部を食害 / クサソテツからも幼虫発見"
  },
  "after": {
    "record_id": "hostplant-906682",
    "insect_id": "species-0039",
    "plant_name": "アキタブキ",
    "plant_family": "キク科",
    "observation_type": "野外（国内）",
    "plant_part": "根茎基部",
    "life_stage": "幼虫",
    "reference": "ga-tsushin-177-torikura-1994a p. 24",
    "notes": "北海道芽室町美生川の河畔林で根茎の食害部または根回りの土中から幼虫を採集、飼育して成虫9頭が羽化（鳥倉1994 p24）"
  }
};
const successorFields = ['observation_type','plant_part','life_stage','notes'];
const actinotiaSuccessor = {
  "before": {
    "record_id": "hostplant-913321",
    "insect_id": "species-5920",
    "plant_name": "オトギリソウ",
    "plant_family": "オトギリソウ科",
    "observation_type": "",
    "plant_part": "",
    "life_stage": "",
    "reference": "ga-tsushin-134-ogi-1986b p. 143",
    "notes": "食草としてHypericum erectus（オトギリソウ、オトギリソウ科）を記録"
  },
  "after": {
    "record_id": "hostplant-913321",
    "insect_id": "species-5920",
    "plant_name": "オトギリソウ",
    "plant_family": "オトギリソウ科",
    "observation_type": "文献",
    "plant_part": "",
    "life_stage": "幼虫",
    "reference": "ga-tsushin-134-ogi-1986b p. 143",
    "notes": "1985年8月1日、北海道苫小牧市錦岡でオトギリソウにいた幼虫1頭を採集、8月24日雄1頭が羽化 / 前年8月13日にも同種幼虫を採集し蛹で越冬後、翌年5月21日に雄1頭羽化 / 旧報の別種誤同定を訂正した原報（小木1986 p.143）"
  }
};
const actinotiaSuccessorFields = ['observation_type','life_stage','notes'];
function projectSuccessor(actual, predecessorAfter) {
  const erratumArchived=jhj154Fixture.archived[0].retired;
  const erratumChanged=jhj154Fixture.changed[0];
  if(predecessorAfter.record_id===erratumArchived.record_id){
    assert.equal(actual,undefined,'false original host must not return');
    assert.deepEqual(predecessorAfter,erratumArchived);
    return erratumArchived;
  }
  if(predecessorAfter.record_id===erratumChanged.before.record_id){
    assert.deepEqual(actual,erratumChanged.after);
    assert.deepEqual(predecessorAfter,erratumChanged.before);
    return erratumChanged.before;
  }
  actual=projectCondition4Row(actual,predecessorAfter,'citation127');
  actual=projectPreyResidual9(actual,predecessorAfter,'citation127');
  if (predecessorAfter.record_id === actinotiaSuccessor.before.record_id) {
    assert.deepEqual(predecessorAfter, actinotiaSuccessor.before);
    assert.deepEqual(actual, actinotiaSuccessor.after);
    const changed=Object.keys(actinotiaSuccessor.before).filter(k=>actinotiaSuccessor.before[k]!==actinotiaSuccessor.after[k]).sort();
    assert.deepEqual(changed,[...actinotiaSuccessorFields].sort());
    const projected={...actual};
    for(const key of actinotiaSuccessorFields) projected[key]=actinotiaSuccessor.before[key];
    assert.deepEqual(projected,predecessorAfter);
    return projected;
  }
  if (predecessorAfter.record_id !== successor.before.record_id) return actual;
  assert.deepEqual(predecessorAfter, successor.before, 'successor must start from sealed B127 after');
  assert.deepEqual(actual, successor.after, 'entire successor row must match');
  const changed = Object.keys(successor.before).filter(k => successor.before[k] !== successor.after[k]);
  assert.deepEqual(changed.sort(), [...successorFields].sort());
  const projected = {...actual};
  for (const key of successorFields) projected[key] = successor.before[key];
  assert.deepEqual(projected, predecessorAfter, 'limited inverse projection');
  return projected;
}


function read(name){
  return toObjects(parseCsv(fs.readFileSync(new URL(name,import.meta.url),'utf8'))).map(({__recordIndex,...row})=>row);
}
function verify(rows){
  const byId=new Map(rows.map(row=>[row.record_id,row]));
  assert.equal(byId.size,rows.length);
  for(const {before,after,url} of changes){
    assert.deepEqual(projectSuccessor(projectJhj22Predecessor(projectJhj16Predecessor(projectHostRole13Row(byId.get(after.record_id)))),after),after,after.record_id);
    assert.deepEqual({...before,reference:after.reference},after,after.record_id);
    const oldAtoms=before.reference.split(/[;；]/).map(x=>x.trim()).filter(Boolean);
    const newAtoms=after.reference.split(/[;；]/).map(x=>x.trim()).filter(Boolean);
    const added=newAtoms.filter(a=>!oldAtoms.includes(a));
    assert.equal(added.length,1,after.record_id);
    assert.equal(getSourceLink(added[0]),url,after.record_id);
    assert.ok(getReferenceMetaList(after.reference).some(x=>x.link===url),after.record_id);
    const removed=oldAtoms.filter(a=>!newAtoms.includes(a));
    assert.equal(removed.length,1,after.record_id);
    assert.equal(getSourceLink(removed[0]),null,removed[0]);
  }
}
test('citation ledger is sealed, exact and does not change biological records',()=>{
  assert.equal(createHash('sha256').update(ledgerBytes).digest('hex'),expectedHash);
  assert.equal(changes.length,127);assert.equal(new Set(changes.map(x=>x.after.record_id)).size,127);
  const src=read('../normalized_data/hostplants.csv'),pub=read('../public/hostplants.csv');
  assert.deepEqual(src,pub);verify(src);
});
test('each single reverted citation is rejected',()=>{
  const rows=read('../normalized_data/hostplants.csv');
  const indices=new Map(rows.map((row,i)=>[row.record_id,i]));
  for(const {before,after} of changes){
    const i=indices.get(after.record_id), saved=rows[i];
    if(i===undefined){
      assert.equal(after.record_id,jhj154Fixture.archived[0].retired.record_id);
      rows.push(before);
      assert.throws(()=>verify(rows),undefined,after.record_id);
      rows.pop();
      continue;
    }
    rows[i]=before;
    assert.throws(()=>verify(rows),undefined,after.record_id);
    rows[i]=saved;
  }
});

test('one exact biological successor; mutation of any single field is rejected',()=>{
  const rows=read('../normalized_data/hostplants.csv');
  const i=rows.findIndex(x=>x.record_id===successor.after.record_id);
  assert.ok(i>=0); assert.deepEqual(rows[i],successor.after);
  const old=rows[i];
  for (const key of Object.keys(successor.after)) {
    // Specifically revert the biological fields; preserve the other fields when testing a mutation.
    rows[i]={...old,[key]:successorFields.includes(key)?successor.before[key]:old[key]+'-tampered'};
    assert.throws(()=>verify(rows),undefined,key);
  }
  const historical = changes.find(x=>x.after.record_id===successor.after.record_id);
  assert.ok(historical);
  rows[i]={...old,reference:historical.before.reference};
  assert.throws(()=>verify(rows),undefined,'citation-only reversal rejected');
  rows[i]=old;
  verify(rows);
});

test('Actinotia author-correction successor permits only exact row and preserves sealed citation',()=>{
  const rows=read('../normalized_data/hostplants.csv');
  const i=rows.findIndex(x=>x.record_id===actinotiaSuccessor.after.record_id);
  const saved=rows[i]; assert.deepEqual(saved,actinotiaSuccessor.after);
  for(const key of Object.keys(saved)){
    rows[i]={...saved,[key]:actinotiaSuccessorFields.includes(key)?actinotiaSuccessor.before[key]:saved[key]+'-tampered'};
    assert.throws(()=>verify(rows),undefined,key);
  }
  const historical=changes.find(x=>x.after.record_id===saved.record_id);
  rows[i]={...saved,reference:historical.before.reference};
  assert.throws(()=>verify(rows));
  rows[i]=saved; verify(rows);
});
