import {projectThreeSourceRoleRaw} from '../scripts/lib/threeSourceRoleHistory.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import Papa from 'papaparse';
import {readPendingEight,projectPendingEightFile,readPendingEightSolo,projectPendingEightRows,projectPendingLatestFile,projectPendingLatestRows,readPendingEightBridge,projectPendingRebasedFile,readPendingRebased} from '../scripts/lib/pendingEightHistory.mjs';
import {findInsectByRouteName} from '../src/utils/insectSlug.js';

const sha=x=>createHash('sha256').update(x).digest('hex');
const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url));
const parse=b=>{const p=Papa.parse(b.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const f=readPendingEight();
const retired=['species-21798','species-SC240','species-SC290','species-22679'];
test('combined exact source receipts reconstruct every solo postimage and whole predecessor without changing original audit fixtures',()=>{
 for(const [p,entry] of Object.entries(f.files)){
  const live=projectPendingLatestFile(p,read(p),{strict:true});
  assert.equal(sha(live),entry.after_sha,p);
  const prior=projectPendingEightFile(p,live,'baseline',{strict:true,liveOnly:true});
  assert.equal(sha(prior),entry.before_sha,p);
  for(const s of f.order){
   const solo=readPendingEightSolo(p,live,s);
   assert.equal(sha(solo),entry.solo[s]?.sha??entry.before_sha,p+':'+s);
   assert.equal(sha(projectPendingEightFile(p,solo,'baseline',{strict:true})),entry.before_sha);
  }
  assert.throws(()=>projectPendingEightFile(p,Buffer.concat([live,Buffer.from('\n')]),'baseline',{strict:true}),p);
  for(const x of entry.edits){
   if(x.after.length){
    const a=live.toString().replace(x.after.join(''),x.after.join('')+'tamper\n');
    assert.notEqual(a,live.toString());
    assert.throws(()=>projectPendingEightFile(p,a,'baseline',{strict:true}),p+':'+x.at);
   }else{
    const lines=live.toString().match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
    lines.splice(x.afterAt,0,...x.before);
    assert.throws(()=>projectPendingEightFile(p,lines.join(''),'baseline',{strict:true}),p+':retired');
   }
  }
 }
 for(const [p,h] of Object.entries(f.protected_sha))assert.equal(sha(read(p)),h,p);
 for(const [p,h] of Object.entries(f.original_audits))assert.equal(sha(read(p)),h,p);
});
test('aggregate live 32 exact changed or retired records, all four retired owner dependencies null and untouched rows intact',()=>{
 const counts={insects:[10073,10069,17,4],hostplants:[22169,22169,7,0],general_notes:[9634,9634,3,0],plant_species_identification:[18,18,1,0]};
 let total=0;
 for(const [table,[beforeCount,afterCount,changedCount,retiredCount]] of Object.entries(counts)){
  const p='normalized_data/'+table+'.csv',live=projectPendingLatestFile(p,read(p),{strict:true}),current=parse(live),prior=parse(projectPendingEightFile(p,live,'baseline',{strict:true})),key=Object.keys(current[0])[0];
  assert.equal(prior.length,beforeCount);assert.equal(current.length,afterCount);
  const a=new Map(prior.map(r=>[r[key],r])),b=new Map(current.map(r=>[r[key],r]));
  assert.equal(a.size,beforeCount);assert.equal(b.size,afterCount);
  assert.equal([...a.keys()].filter(k=>!b.has(k)).length,retiredCount);
  assert.equal([...b.keys()].filter(k=>!a.has(k)).length,0);
  assert.equal([...b.keys()].filter(k=>JSON.stringify(a.get(k))!==JSON.stringify(b.get(k))).length,changedCount);
  total+=changedCount+retiredCount;
  if(table!=='plant_species_identification')assert.deepEqual(live,projectPendingLatestFile('public/'+table+'.csv',read('public/'+table+'.csv'),{strict:true}));
  if(table==='insects'){
   assert.deepEqual(projectPendingEightRows(current,table,{strict:true}),prior);
   for(const id of retired){assert.ok(a.has(id));assert.ok(!b.has(id));}
   assert.throws(()=>projectPendingEightRows([...current].reverse(),table,{strict:true}));
   assert.throws(()=>projectPendingEightRows([...current,a.get(retired[0])],table,{strict:true}));
   for(const [id,r] of b)if(JSON.stringify(a.get(id))!==JSON.stringify(r))assert.throws(()=>projectPendingEightRows(current.map(x=>x.insect_id===id?{...x,notes:x.notes+'tamper'}:x),table,{strict:true}));
   const routes=current.map(r=>({id:r.insect_id,type:r.subfamily==='Scolytinae'?'barkbeetle':r.family==='Buprestidae'?'beetle':'moth',name:r.japanese_name,scientificName:r.scientific_name}));
   for(const [term,owner,type] of [['Agrilus toyamai','species-10084','beetle'],['Coptodryas izuensis','species-SC278','barkbeetle'],['Xyleborus ashuensis','species-SC279','barkbeetle']])assert.equal(findInsectByRouteName(routes,term,type)?.id,owner);
  }
  if(table==='hostplants'||table==='general_notes')for(const id of retired)assert.ok(!current.some(r=>r.insect_id===id));
 }
 assert.equal(total,32);
});
test('corrupt aggregate fixture is rejected independently of source fixture contents',t=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'pending-eight-bad-'));t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
 const rel='data/source_audits/pending-eight-integration-2026-12-27.json';fs.mkdirSync(path.join(temp,'data/source_audits'),{recursive:true});
 fs.writeFileSync(path.join(temp,rel),Buffer.concat([read(rel),Buffer.from(' ')]));
 assert.throws(()=>readPendingEight(temp),/aggregate seal/);
});

test('latest 33 scope exact inverse retains upstream and validates historical bridge without modifying live CSV',()=>{
 const path='data/source_audits/pending-eight-845d63b-rebase-2026-12-28.json',bytes=read(path),m=JSON.parse(bytes);
 assert.equal(sha(bytes),'55dffc05be49e09b61bc3159aca764da851dd9cdcd535f80933b89c52de2566b');
 assert.deepEqual(readPendingRebased(),m);
 assert.equal(m.parent,'845d63b17627cc39b9d087ee29f2add9fd9714cc');
 assert.equal(m.priorManifestSHA,'44bcf724a8f1604a63deb6ec5288e8a51b0e41f093e91e10d6b131d392eea487');
 assert.equal(m.order.length,9);assert.equal(m.scope.hostplants_modify,8);
 let total=0;
 for(const [p,e] of Object.entries(m.files)){
  const live=projectThreeSourceRoleRaw(p,read(p),{strict:true});assert.equal(sha(live),e.after_sha,p);
  const l=live.toString().match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
  for(const x of [...e.edits].reverse()){
   assert.deepEqual(l.slice(x.afterAt,x.afterAt+x.after.length),x.after,p);
   l.splice(x.afterAt,x.after.length,...x.before);
  }
  assert.equal(sha(l.join('')),e.before_sha,p);
  assert.equal(sha(projectPendingRebasedFile(p,live,{strict:true,liveOnly:true})),e.before_sha,p);
  assert.throws(()=>projectPendingRebasedFile(p,Buffer.concat([live,Buffer.from('\n')]),{strict:true,liveOnly:true}));
  assert.throws(()=>projectPendingRebasedFile(p,Buffer.from(l.join('')),{strict:true,liveOnly:true}));
  if(p.startsWith('normalized_data/'))total+=e.edits.length;
 }
 assert.equal(total,33);
 const bridge=readPendingEightBridge();assert.equal(Object.keys(bridge.files).length,4);
 for(const [p,e] of Object.entries(bridge.files)){
  const live=projectThreeSourceRoleRaw(p,read(p),{strict:true}),old=projectPendingLatestFile(p,live,{strict:true});
  assert.equal(sha(old),e.beforeSHA);assert.equal(sha(live),e.afterSHA);
  assert.deepEqual(projectPendingLatestRows(parse(live),p.split('/').pop().slice(0,-4),{strict:true}),parse(old));
  assert.throws(()=>projectPendingLatestFile(p,Buffer.concat([live,Buffer.from('\n')]),{strict:true}));
  assert.throws(()=>projectPendingLatestRows(parse(live).slice(1),p.split('/').pop().slice(0,-4),{strict:true}));
 }
});
