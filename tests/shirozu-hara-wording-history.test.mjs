import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import Papa from 'papaparse';
import {readShirozuWording,projectH006170Raw,projectShirozuWordingRaw,projectShirozuWordingRows,verifyShirozuWordingState,
 beforeButterflyLarvaeRaw,beforeButterflyLarvaeRows,checkButterflyLarvae,readH630Part,currentH630Part,readButterflyLarvaeAudit}
 from '../scripts/lib/shirozuHara.mjs';
import {readThreeSourceRole,projectThreeSourceRoleRaw,projectThreeSourceRoleRows} from '../scripts/lib/threeSourceRoleHistory.mjs';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {buildInsectDetailNotes,getInsectSeasonMonths,getInsectSeasonText,parseInsectDetailSeason} from '../src/utils/insectDetailNotes.js';
import {getPublicHostPlantEvidenceNotes} from '../src/utils/publicHostPlantNotes.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {getFoodWebPlantRole} from '../src/utils/foodWebRelations.js';
import {getSourceLink} from '../src/utils/sourceLinks.js';
const sha=x=>createHash('sha256').update(x).digest('hex');
const read=x=>projectH006170Raw(x,fs.readFileSync(new URL('../'+x,import.meta.url)),{strict:true});
const parse=b=>{const p=Papa.parse(b.toString(),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const file=t=>'normalized_data/'+t+'.csv', mirror=t=>'public/'+t+'.csv';
const f=readShirozuWording(), strict={strict:true};
const live=Object.fromEntries(Object.keys(f.tables).map(t=>[t,read(file(t))]));
const base=Object.fromEntries(Object.keys(f.tables).map(t=>[t,projectShirozuWordingRaw(file(t),live[t],strict)]));
const tableFor=p=>p.split('/').at(-1).replace('.csv','');
const rawReader=data=>p=>data[tableFor(p)];

test('wording exact seven-cell successor and CRLF inverse preserve H630, PR346 and older sealed history',()=>{
 assert.equal(verifyShirozuWordingState(read),'after');
 const j091=parse(live.general_notes).find(r=>r.record_id==='note-shirozu-hara-j091-season');
 assert.equal(j091.content,'年1回、7〜8月に発生し、10月ごろまで、生き残った雌が見られることもある。');
 assert.equal(verifyShirozuWordingState(rawReader(base),{requireAfter:false}),'before');
 const audit=readButterflyLarvaeAudit(), h630=currentH630Part(), three=readThreeSourceRole();
 assert.equal(readH630Part().rowCount,22351);
 assert.equal(h630.rowCount,22304);
 assert.equal(h630.index,6273);
 for(const [t,plan] of Object.entries(f.tables)){
  assert.equal(sha(live[t]),plan.afterSHA);
  assert.deepEqual(read(mirror(t)),live[t]);
  assert.equal(sha(base[t]),plan.beforeSHA);
  assert.equal((live[t].toString().match(/\r\n/g)||[]).length,plan.crlf);
  assert.equal((base[t].toString().match(/\r\n/g)||[]).length,plan.crlf);
  assert.deepEqual(projectShirozuWordingRaw(mirror(t),read(mirror(t)),strict),base[t]);
  assert.equal(projectShirozuWordingRaw(file(t),live[t].toString(),strict),base[t].toString());
  assert.equal(projectShirozuWordingRaw(file(t),base[t],strict),base[t]);
  const rows=parse(live[t]), prior=projectShirozuWordingRows(rows,t,strict);
  assert.equal(rows.length,plan.rowCount);
  assert.deepEqual(prior,parse(base[t]));
  assert.equal(projectShirozuWordingRows(prior,t,strict),prior);
  const changed=[];
  for(let i=0;i<rows.length;i++){
   const fields=Object.keys(rows[i]).filter(k=>rows[i][k]!==prior[i][k]);
   if(fields.length)changed.push([i+1,rows[i].record_id,fields]);
  }
  assert.deepEqual(changed,plan.changes.map(c=>[c.index,c.id,[c.column]]));
  for(const c of plan.changes){assert.deepEqual(rows[c.index-1],c.after);assert.deepEqual(prior[c.index-1],c.before);}
  const old=beforeButterflyLarvaeRaw(file(t),live[t],strict);
  assert.equal(sha(old),audit.tables[t].before_sha256);
  assert.deepEqual(beforeButterflyLarvaeRows(rows,t,strict),parse(old));
  assert.deepEqual(beforeButterflyLarvaeRaw(mirror(t),read(mirror(t)),strict),old);
  if(t==='hostplants'){
   assert.equal(sha(base[t]),h630.afterSHA);
   const still=prior.find(r=>r.record_id==='hostplant-007250');
   assert.deepEqual(still,h630.after);
   const older=projectThreeSourceRoleRaw(file(t),live[t],strict);
   assert.equal(sha(older),three.beforeSHA);
   assert.deepEqual(projectThreeSourceRoleRows(rows,t,strict),parse(older));
  }
 }
 assert.deepEqual(checkButterflyLarvae(),[]);
 assert.deepEqual(checkButterflyLarvae(true),[]);
 for(const t of Object.keys(f.tables))assert.deepEqual(read(file(t)),live[t]);
});

test('wording rejects partial, unrelated or reordered rows, wrong bytes, old unhedged fourth generation and mixed mirrors',()=>{
 for(const [t,plan] of Object.entries(f.tables)){
  const rows=parse(live[t]);
  const badRaw=[Buffer.concat([live[t],Buffer.from('\n')]),Buffer.from(live[t].toString().replace('species-','species-tamper-')),Buffer.from(live[t].toString().replace('\r\n','\n'))];
  const badRows=[rows.slice(1),[...rows,rows[0]],[...rows].reverse(),[{...rows[0],[Object.keys(rows[0]).at(-1)]:'tamper'},...rows.slice(1)]];
  for(const c of plan.changes){
   const wrong={...c.after,[c.column]:c.after[c.column]+'改変'};
   badRaw.push(Buffer.from(live[t].toString().replace(c.rawAfterLine,c.rawAfterLine.replace(c.after[c.column],wrong[c.column]))));
   badRows.push(rows.map((r,i)=>i===c.index-1?wrong:r));
   if(plan.changes.length>1){
    badRaw.push(Buffer.from(live[t].toString().replace(c.rawAfterLine,c.rawBeforeLine)));
    badRows.push(rows.map((r,i)=>i===c.index-1?c.before:r));
   }
  }
  if(t==='general_notes'){
   const j091=plan.changes.find(c=>c.id==='note-shirozu-hara-j091-season');
   const wrongJ091='年1回、7〜8月に発生し、生き残った雌が10月ごろまで見られることもある。';
   badRaw.push(Buffer.from(live[t].toString().replace(j091.after.content,wrongJ091)));
   badRows.push(rows.map((r,i)=>i===j091.index-1?{...j091.after,content:wrongJ091}:r));
   const c=plan.changes.at(-1), stale='暖地では4〜5月、6〜7月、8〜9月に主に年3回発生し、ときに部分的な第4化が生じる。';
   badRaw.push(Buffer.from(live[t].toString().replace(c.after.content,stale)));
   badRows.push(rows.map((r,i)=>i===c.index-1?{...c.after,content:stale}:r));
  }
  for(const b of badRaw){
   assert.throws(()=>projectShirozuWordingRaw(file(t),b,strict));
   assert.throws(()=>beforeButterflyLarvaeRaw(file(t),b,strict));
   assert.equal(projectShirozuWordingRaw(file(t),b),b);
  }
  for(const b of badRows){
   assert.throws(()=>projectShirozuWordingRows(b,t,strict));
   assert.throws(()=>beforeButterflyLarvaeRows(b,t,strict));
   assert.equal(projectShirozuWordingRows(b,t),b);
  }
 }
 for(const t of Object.keys(f.tables)){
  const mixed={...live,[t]:base[t]};
  assert.throws(()=>verifyShirozuWordingState(rawReader(mixed)));
  assert.throws(()=>verifyShirozuWordingState(rawReader(mixed),{requireAfter:false}));
  assert.throws(()=>verifyShirozuWordingState(p=>p===mirror(t)?base[t]:read(p)));
 }
 assert.throws(()=>verifyShirozuWordingState(rawReader(base)));
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'wording-seal-'));
 try{
  const name='data/source_audits/shirozu-hara-wording-corrections-2026-12-29.json';
  const p=path.join(d,name);fs.mkdirSync(path.dirname(p),{recursive:true});
  fs.writeFileSync(p,Buffer.concat([read(name),Buffer.from('\n')]));
  assert.throws(()=>readShirozuWording(d),/sealed fixture/);
 }finally{fs.rmSync(d,{recursive:true,force:true});}
});

test('seven current wording changes preserve sources, season month sets and host roles',()=>{
 const changes=Object.entries(f.tables).flatMap(([table,p])=>p.changes.map(c=>({...c,table})));
 const taxa= new Set(changes.map(c=>c.before.insect_id));
 const insects=parse(read('normalized_data/insects.csv')).filter(r=>taxa.has(r.insect_id));
 const rows=(data,t)=>parse(data[t]).filter(r=>taxa.has(r.insect_id));
 const convert=data=>new Map(convertNormalizedDataToStandardFormat(insects,rows(data,'hostplants'),rows(data,'general_notes')).butterflies.map(x=>[x.id,x]));
 const a=convert(base), b=convert(live);
 assert.equal(a.size,7);assert.equal(b.size,7);
 const seasonOwners=new Set(changes.filter(c=>c.before.note_type==='出現時期').map(c=>c.before.insect_id));
 for(const id of taxa){
  const old=a.get(id), curr=b.get(id);
  assert.deepEqual(getInsectSeasonMonths(curr),getInsectSeasonMonths(old),id);
  assert.deepEqual(parseInsectDetailSeason([getInsectSeasonText(curr)]),parseInsectDetailSeason([getInsectSeasonText(old)]),id);
  assert.deepEqual(curr.hostPlants,old.hostPlants,id);
  const roles=x=>x.hostPlantsDetailed.map(r=>[r.recordId,r.name,getPlantRecordRole(r),getFoodWebPlantRole(r,r.name)]);
  assert.deepEqual(roles(curr),roles(old),id);
  if(!seasonOwners.has(id))assert.equal(getInsectSeasonText(curr),getInsectSeasonText(old),id);
  else{
   assert.notEqual(getInsectSeasonText(curr),getInsectSeasonText(old),id);
   const lite={_detail:false,type:'butterfly',emergenceTime:getInsectSeasonText(curr)};
   assert.deepEqual(getInsectSeasonMonths(lite),getInsectSeasonMonths(curr),id);
  }
 }
 for(const c of changes){
  const curr=b.get(c.after.insect_id), old=a.get(c.before.insect_id);
  if(c.table==='hostplants'){
   const record=curr.hostPlantsDetailed.find(r=>r.recordId===c.id), before=old.hostPlantsDetailed.find(r=>r.recordId===c.id);
   assert.equal(getPublicHostPlantEvidenceNotes([record]).join(' / '),c.after.notes);
   assert.equal(getPublicHostPlantEvidenceNotes([before]).join(' / '),c.before.notes);
   assert.equal(getPlantRecordRole(record),'host');assert.equal(record.observationType,'飼育');
  }else{
   const record=curr.generalNotes.find(r=>r.recordId===c.id);
   assert.equal(record.content,c.after.content);assert.equal(record.page,c.after.page);assert.equal(record.year,c.after.year);
   assert.equal(getSourceLink(record.reference),getSourceLink(c.before.reference));
   const detail=buildInsectDetailNotes(curr);
   if(c.after.note_type==='出現時期')assert.ok(detail.seasonRecords.some(r=>r.content.includes(c.after.content.replace(/。$/,''))),c.id);
  }
 }
});

test('all 10,069 converted insects keep calendar chart, routes data and plant-use role invariants',()=>{
 const insects=parse(read('normalized_data/insects.csv'));
 const convert=(data)=>Object.values(convertNormalizedDataToStandardFormat(insects,parse(data.hostplants),parse(data.general_notes))).flat();
 const before=convert(base),after=convert(live);
 assert.equal(before.length,10069);assert.equal(after.length,10069);
 const allchanges=Object.values(f.tables).flatMap(p=>p.changes);
 const changed=new Set(allchanges.map(c=>c.after.insect_id));
 const expectedNotes=new Set(f.tables.general_notes.changes.map(c=>c.after.insect_id));
 const expectedSeason=new Set(f.tables.general_notes.changes.filter(c=>c.after.note_type==='出現時期').map(c=>c.after.insect_id));
 const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const d={seasonText:[],notes:[],ecology:[]};
 let roleCount=0;
 for(let i=0;i<before.length;i++){
  const a=before[i],b=after[i],id=a.id;
  assert.equal(id,b.id);
  assert.equal(a.name,b.name);assert.equal(a.scientificName,b.scientificName);
  if(!changed.has(id))assert.ok(eq(a,b),'Untargeted object changed: '+id);
  const ta=getInsectSeasonText(a),tb=getInsectSeasonText(b);
  assert.deepEqual(getInsectSeasonMonths(a),getInsectSeasonMonths(b),id);
  assert.deepEqual(parseInsectDetailSeason([ta]),parseInsectDetailSeason([tb]),id);
  if(ta!==tb)d.seasonText.push(id);
  if(!eq(a.generalNotes,b.generalNotes))d.notes.push(id);
  if(!eq(buildInsectDetailNotes(a).ecologyNotes,buildInsectDetailNotes(b).ecologyNotes))d.ecology.push(id);
  assert.deepEqual(a.hostPlants,b.hostPlants,id);
  const roles=x=>(x.hostPlantsDetailed||[]).map(q=>[q.recordId,q.name,getPlantRecordRole(q),getFoodWebPlantRole(q,q.name)]);
  const ar=roles(a),br=roles(b);roleCount+=ar.length;
  assert.deepEqual(ar,br,id);
  if(id==='species-20246'){
   assert.deepEqual(getInsectSeasonMonths(b),[7,8,9,10]);
   assert.deepEqual(parseInsectDetailSeason([tb]),{months:[7,8,9,10],
    periods:[7.1,7.2,7.3,8.1,8.2,8.3,9.1,9.2,9.3,10.1,10.2,10.3],fuzzyMonths:[],fuzzyPeriods:[]});
   const season=buildInsectDetailNotes(b).seasonRecords;
   assert.ok(season.some(r=>r.content===f.tables.general_notes.changes.find(c=>c.id==='note-shirozu-hara-j091-season').after.content
     && r.sources.includes('原色日本蝶類幼虫大図鑑 第1巻 p. 63')));
   assert.deepEqual(getInsectSeasonMonths({_detail:false,type:'butterfly',emergenceTime:tb}),[7,8,9,10]);
  }
 }
 assert.equal(roleCount,22304);
 assert.deepEqual(new Set(d.notes),expectedNotes);
 assert.deepEqual(new Set(d.seasonText),expectedSeason);
 assert.deepEqual(new Set(d.ecology),new Set(f.tables.general_notes.changes.filter(c=>c.after.note_type==='生態情報').map(c=>c.after.insect_id)));
});
