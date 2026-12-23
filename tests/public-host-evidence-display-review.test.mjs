import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import crypto from 'node:crypto';
import Papa from 'papaparse';
import {
  getPublicHostPlantEvidenceNotes,
  getPublicHostPlantNoteSegments,
} from '../src/utils/publicHostPlantNotes.js';
const bytes=fs.readFileSync(new URL('../data/source_audits/host-evidence-display-2026-12-23.json',import.meta.url));
const ledger=JSON.parse(bytes);
const data=fs.readFileSync(new URL('../normalized_data/hostplants.csv',import.meta.url),'utf8');
const rows=Papa.parse(data,{header:true,skipEmptyLines:true}).data;
const oldLifecycle = segment=>/地中性|越冬|年[0-9一二三]化|出現|発生|羽化/.test(segment);
const oldPlantPart = segment=>/葉|花|蕾|茎|根|枝|幹|樹皮|果実|種子|花粉|（[^）]*科）/.test(segment);
const oldRearing = segment=>/から(?:の)?羽化|羽化(?:個体|標本)|(?:[0-9０-９]+|全)頭(?:が|とも)?羽化/.test(segment)||(/飼育|蛹|同定/.test(segment)&&/羽化(?:せず|しなかった)/.test(segment));
const forRecord = r=>({name:r.plant_name,notes:r.notes,recordId:r.record_id});
const show=(seg,id)=>getPublicHostPlantEvidenceNotes([{notes:seg,recordId:id}]);
test('all reviewed historical evidence cases are explicitly classified without changing source data',()=>{
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),'a95691178c7dfcfb565ee8e1e04432c538a5d19f7290f7a99145391f749b20bc');
  const byDecision={show:127,hold:4,hide:4,'legacy-hide':26};
  for(const [k,v] of Object.entries(byDecision))assert.equal(ledger.filter(x=>x.decision===k).length,v);
  assert.equal(new Set(ledger.map(x=>JSON.stringify([x.id,x.seg]))).size,161);
  for(const x of ledger)assert.equal(show(x.seg,x.id).includes(x.seg),x.decision==='show',x.id+' '+x.seg);
});
test('all current host evidence that previously appeared still appears; reviewed unchanged source segments follow the exact decisions',()=>{
  const decisions=new Map(ledger.map(x=>[JSON.stringify([x.id,x.seg]),x.decision]));
  for(const r of rows){
    const item=forRecord(r),segments=getPublicHostPlantNoteSegments(item.notes,item.name),actual=getPublicHostPlantEvidenceNotes([item]);
    for(const seg of segments){
      if(!oldLifecycle(seg)||oldPlantPart(seg)||oldRearing(seg))assert.ok(actual.includes(seg),r.record_id+' '+seg);
      const known=decisions.get(JSON.stringify([r.record_id,seg]));
      if(known)assert.equal(actual.includes(seg),known==='show',r.record_id+' '+seg);
    }
  }
});
test('negative rearing result and original correction appear; uncertain attribution and noise remain hidden',()=>{
  const example=rows.find(r=>r.record_id==='hostplant-004802');
  assert.ok(example);
  assert.deepEqual(getPublicHostPlantEvidenceNotes([forRecord(example)]),['タイサンボクで飼育すると摂食したが2齢で死亡','羽化までの成育は確認されていない（白水2006 p.29）']);
  const revised=rows.find(r=>r.record_id==='hostplant-901796');
  assert.equal(getPublicHostPlantEvidenceNotes([forRecord(revised)]).length,2);
  const iwata='宮崎県内で著者が幼虫を採集し、この植物で蛹化・羽化できることを確認した';
  const kobayashi='奄美大島大和村国直で得た蛹から成虫が羽化した';
  assert.deepEqual(show(iwata,'host-literature-20261201-077'),[iwata]);
  assert.deepEqual(show(iwata,'host-literature-20261201-079'),[]);
  assert.deepEqual(show(iwata),[]);
  assert.deepEqual(show(kobayashi,'host-literature2-20261201-033'),[kobayashi]);
  assert.deepEqual(show(kobayashi,'unknown'),[]);
  for(const s of ['6月に羽化する','冬は蛹で越冬する','OCR索引: 123','掲載頁: 12'])assert.deepEqual(show(s),[]);
});
