import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Papa from 'papaparse';
import {createHash} from 'node:crypto';
import {projectEsakiiRaw,readWinter5,projectWinter5Raw,projectWinter5Rows,verifyWinter5State,verifyH324H056State,verifyH006170State,checkButterflyLarvae} from '../scripts/lib/shirozuHara.mjs';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {getHostPlantNoteCleanup,getPublicHostPlantNote} from '../src/utils/publicHostPlantNotes.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {getFoodWebPlantRole} from '../src/utils/foodWebRelations.js';
import {getInsectSeasonMonths,getInsectSeasonText,parseInsectDetailSeason} from '../src/utils/insectDetailNotes.js';
import {buildInsectPath} from '../src/utils/insectSlug.js';
import {normalizePlantKey} from '../src/utils/plantNameUtils.js';
import {classifyPlantInsects,collectPlantRelationMembers} from '../src/utils/plantInsectRelations.js';

const read=f=>projectEsakiiRaw(f,fs.readFileSync(new URL('../'+f,import.meta.url)));
const strict={strict:true},f=readWinter5(),sha=x=>createHash('sha256').update(x).digest('hex');
const parse=b=>{const p=Papa.parse(b.toString(),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const ht='normalized_data/hostplants.csv',hp='public/hostplants.csv';
const current=read(ht),prior=projectWinter5Raw(ht,current,strict);
test('five exact role/notes successors invert to H324/H056 and H006170 predecessor without altering earlier source guards',()=>{
  assert.equal(verifyWinter5State(read),'after');assert.equal(verifyH324H056State(read),'after');assert.equal(verifyH006170State(read),'after');
  assert.equal(sha(current),f.afterSHA);assert.equal(sha(prior),f.beforeSHA);assert.deepEqual(read(hp),current);
  assert.deepEqual(projectWinter5Raw(hp,read(hp),strict),prior);assert.equal(projectWinter5Raw(ht,current.toString(),strict),prior.toString());
  assert.deepEqual(projectWinter5Raw(ht,prior,strict),prior);
  let expected=prior.toString();for(const c of f.changes)expected=expected.replace(c.rawBeforeLine,c.rawAfterLine);
  assert.deepEqual(Buffer.from(expected),current);
  const beforeRows=parse(prior),afterRows=parse(current);assert.equal(beforeRows.length,f.rowCount);assert.equal(afterRows.length,f.rowCount);
  assert.equal(current.toString().match(/\r\n/g).length,f.crlf);assert.equal(prior.toString().match(/\r\n/g).length,f.crlf);
  const changes=new Map(f.changes.map(c=>[c.oldRow.record_id,c]));
  assert.deepEqual(afterRows,beforeRows.map(r=>changes.get(r.record_id)?.newRow??r));
  assert.deepEqual(projectWinter5Rows(afterRows,'hostplants',strict),beforeRows);assert.equal(projectWinter5Rows(beforeRows,'hostplants',strict),beforeRows);
  for(const c of f.changes){assert.deepEqual(beforeRows[c.index-1],c.oldRow);assert.deepEqual(afterRows[c.index-1],c.newRow);assert.equal(getHostPlantNoteCleanup(c.newRow.notes).note,c.newRow.notes);assert.equal(getPublicHostPlantNote(c.newRow.notes),c.newRow.notes);}
  assert.equal(afterRows.at(-1).record_id,'hostplant-006170');
  assert.deepEqual(checkButterflyLarvae(),[]);assert.deepEqual(checkButterflyLarvae(true),[]);
  assert.deepEqual(read(ht),current);assert.deepEqual(read(hp),current);
});
test('Winter5 rejects mutated, partial, reordered, duplicate and mixed mirror states; predecessor only by explicit request',()=>{
  const rows=parse(current), old=parse(prior), c=f.changes[0];
  const bad=[current.subarray(0,-1),Buffer.concat([current,Buffer.from('\n')]),Buffer.from(current.toString().replace(c.rawAfterLine,c.rawBeforeLine)),Buffer.from(current.toString().replace(c.rawAfterLine,c.rawAfterLine.replace('摂食未確認','飼育')))];
  for(const b of bad){assert.throws(()=>projectWinter5Raw(ht,b,strict));assert.equal(projectWinter5Raw(ht,b),b);}
  for(const r of [rows.slice(1),[...rows,c.newRow],[...rows].reverse(),rows.map((r,i)=>i===c.index-1?c.oldRow:r),rows.map((r,i)=>i===c.index-1?{...c.newRow,notes:'改変'}:r)]){assert.throws(()=>projectWinter5Rows(r,'hostplants',strict));assert.equal(projectWinter5Rows(r,'hostplants'),r);}
  const previous=file=>[ht,hp].includes(file)?prior:read(file);
  assert.equal(verifyWinter5State(previous,{requireAfter:false}),'before');assert.throws(()=>verifyWinter5State(previous));
  assert.throws(()=>verifyWinter5State(file=>file===hp?prior:read(file)));
  assert.throws(()=>verifyWinter5State(file=>[ht,hp].includes(file)?bad[2]:read(file)));
  assert.equal(old.at(-1).record_id,'hostplant-006170');
});
test('all 10069 owners keep routes and calendar; only three host roles become collection and two literature hosts retain host role',()=>{
  const I=parse(read('normalized_data/insects.csv')),N=parse(read('normalized_data/general_notes.csv'));
  const convert=h=>Object.values(convertNormalizedDataToStandardFormat(I,parse(h),N)).flat();
  const a=convert(prior),b=convert(current);
  assert.equal(a.length,10069);assert.equal(b.length,10069);
  const changes=new Map(f.changes.map(c=>[c.oldRow.record_id,c]));
  const roles=i=>(i.hostPlantsDetailed||[]).map(r=>[r.recordId,r.name,getPlantRecordRole(r),getFoodWebPlantRole(r,r.name)]);
  let modified=0,total=0;
  for(let j=0;j<a.length;j++){const p=a[j],q=b[j],oldRoles=roles(p),newRoles=roles(q);
    assert.equal(p.id,q.id);assert.equal(buildInsectPath(p,'ja'),buildInsectPath(q,'ja'));assert.equal(buildInsectPath(p,'en'),buildInsectPath(q,'en'));assert.deepEqual(getInsectSeasonMonths(p),getInsectSeasonMonths(q));assert.equal(getInsectSeasonText(p),getInsectSeasonText(q));assert.deepEqual(parseInsectDetailSeason([getInsectSeasonText(p)]),parseInsectDetailSeason([getInsectSeasonText(q)]));
    assert.equal(oldRoles.length,newRoles.length);total+=oldRoles.length;
    if(!['species-6028','species-6113'].includes(p.id)){assert.deepEqual(p,q);continue;}
    for(let k=0;k<oldRoles.length;k++){let r=oldRoles[k],n=newRoles[k],c=changes.get(r[0]);
      if(!c){assert.deepEqual(p.hostPlantsDetailed[k],q.hostPlantsDetailed[k]);assert.deepEqual(r,n);continue;}
      modified++;assert.equal(r[0],n[0]);assert.equal(r[1],n[1]);assert.equal(r[2],'host');assert.equal(n[2],c.newRow.observation_type==='摂食未確認'?'collection':'host');assert.equal(n[3],c.newRow.observation_type==='摂食未確認'?null:r[3]);
      assert.equal(q.hostPlantsDetailed[k].observationType,c.newRow.observation_type);assert.equal(q.hostPlantsDetailed[k].notes,c.newRow.notes.split(/[\r\n\/／;；。]+/).map(x=>x.trim()).filter(Boolean).join(' / '));
    }
    const count=(l,role)=>l.filter(r=>r[2]===role).length;
    if(p.id==='species-6028'){assert.equal(count(oldRoles,'host'),7);assert.equal(count(newRoles,'host'),4);assert.equal(count(oldRoles,'collection'),2);assert.equal(count(newRoles,'collection'),5);}
    else {assert.equal(count(oldRoles,'host'),4);assert.equal(count(newRoles,'host'),4);}
  }
  assert.equal(modified,5);assert.equal(total,22305);
  for(const locale of ['ja','en'])for(const c of f.changes){
    const plant=c.oldRow.plant_name, targetNames=[plant], normalizedTargets=new Set([normalizePlantKey(plant)]);
    const reverse=all=>classifyPlantInsects(all,{targetNames,normalizedTargets,locale,relationMembers:collectPlantRelationMembers({allInsects:all,normalizedTargets})}).map(x=>[x.id,x.hasHost,x.hasFlowerVisit,x.hasDeadLeaves,x.hasCollection,x.path]).sort((a,b)=>a[0].localeCompare(b[0]));
    const old=reverse(a),now=reverse(b),id=c.oldRow.insect_id;
    assert.deepEqual(old.filter(x=>x[0]!==id),now.filter(x=>x[0]!==id));
    const p=old.find(x=>x[0]===id),q=now.find(x=>x[0]===id);assert.ok(p&&q);assert.equal(p[1],true);assert.equal(p[5],q[5]);
    if(c.newRow.observation_type==='摂食未確認'){assert.equal(q[4],true);assert.equal(q[1],false);}else assert.deepEqual(q,p);
  }
});
