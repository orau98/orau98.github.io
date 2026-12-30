import {projectCryptocephalusScopeRaw} from '../scripts/lib/cryptocephalusScopeHistory.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Papa from 'papaparse';
import {createHash} from 'node:crypto';
import {readH913375,projectH913375Raw,projectH913375Rows,verifyH913375State,verifyEsakiiState,verifyWinter5State,verifyH324H056State,verifyH006170State,checkButterflyLarvae} from '../scripts/lib/shirozuHara.mjs';
import {getHostPlantNoteCleanup,getPublicHostPlantNote} from '../src/utils/publicHostPlantNotes.js';
import {getSourceLink} from '../src/utils/sourceLinks.js';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {getFoodWebPlantRole} from '../src/utils/foodWebRelations.js';
import {getInsectSeasonMonths,getInsectSeasonText,parseInsectDetailSeason} from '../src/utils/insectDetailNotes.js';
import {buildInsectPath} from '../src/utils/insectSlug.js';
import {normalizePlantKey} from '../src/utils/plantNameUtils.js';
import {classifyPlantInsects,collectPlantRelationMembers} from '../src/utils/plantInsectRelations.js';
const read=f=>projectCryptocephalusScopeRaw(f,fs.readFileSync(new URL('../'+f,import.meta.url)));
const strict={strict:true},f=readH913375(),sha=x=>createHash('sha256').update(x).digest('hex');
const parse=raw=>{const p=Papa.parse(raw.toString(),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const ht='normalized_data/hostplants.csv',hp='public/hostplants.csv',current=read(ht),prior=projectH913375Raw(ht,current,strict),oldRows=parse(prior),newRows=parse(current);
test('one exact collection-only correction retains the whole prior Esakii and source history',()=>{
  assert.equal(verifyH913375State(read),'after');assert.equal(verifyEsakiiState(read),'after');assert.equal(verifyWinter5State(read),'after');assert.equal(verifyH324H056State(read),'after');assert.equal(verifyH006170State(read),'after');
  assert.equal(sha(prior),f.beforeSHA);assert.equal(sha(current),f.afterSHA);assert.deepEqual(current,read(hp));assert.deepEqual(projectH913375Raw(hp,current,strict),prior);
  assert.equal(projectH913375Raw(ht,current.toString(),strict),prior.toString());assert.deepEqual(projectH913375Raw(ht,prior,strict),prior);
  assert.deepEqual(current,Buffer.from(prior.toString().replace(f.beforeLine,f.afterLine)));assert.deepEqual(prior,Buffer.from(current.toString().replace(f.afterLine,f.beforeLine)));
  assert.equal(oldRows.length,f.count);assert.equal(newRows.length,f.count);assert.equal(prior.toString().match(/\r\n/g).length,f.crlf);assert.equal(current.toString().match(/\r\n/g).length,f.crlf);
  assert.deepEqual(newRows,oldRows.map((r,i)=>i===f.rowIndex?f.afterRow:r));assert.deepEqual(oldRows[f.rowIndex],f.beforeRow);assert.deepEqual(projectH913375Rows(newRows,'hostplants',strict),oldRows);
  assert.equal(getHostPlantNoteCleanup(f.afterRow.notes).note,f.afterRow.notes);assert.equal(getPublicHostPlantNote(f.afterRow.notes,f.afterRow.plant_name),f.afterRow.notes);
  assert.equal(new Set(newRows.map(r=>r.record_id)).size,newRows.length);
  assert.equal(newRows.at(-1).record_id,'host-inoue1982-4389-02');assert.equal(newRows.at(-2).record_id,'host-inoue1982-4389-01');assert.equal(newRows.at(-3).record_id,'hostplant-006170');
  assert.equal(getSourceLink(f.afterRow.reference),'https://publ.moth.jp/tsushin/151-200/jhj163.pdf#page=11');
  assert.deepEqual(checkButterflyLarvae(),[]);assert.deepEqual(checkButterflyLarvae(true),[]);assert.deepEqual(read(ht),current);assert.deepEqual(read(hp),current);
});
test('H913375 rejects altered raw/row, unrelated modifications, partial/mixed mirrors and does not relax historical state',()=>{
  for(const raw of [current.subarray(0,-1),Buffer.concat([current,Buffer.from('\n')]),Buffer.from(current.toString().replace(f.afterLine,f.afterLine.replace('摂食未確認','飼育'))),Buffer.from(current.toString().replace(f.afterLine,f.afterLine.replace('推定','確定'))),Buffer.from(current.toString().replace('species-','species-altered-'))]){
    assert.throws(()=>projectH913375Raw(ht,raw,strict));assert.equal(projectH913375Raw(ht,raw),raw);
  }
  for(const a of [newRows.slice(1),[...newRows,f.afterRow],[...newRows].reverse(),newRows.map((r,i)=>i===f.rowIndex?{...r,notes:'改変'}:r),newRows.map((r,i)=>i===0?{...r,notes:'無関係改変'}:r)]){
    assert.throws(()=>projectH913375Rows(a,'hostplants',strict));assert.equal(projectH913375Rows(a,'hostplants'),a);
  }
  const old=file=>[ht,hp].includes(file)?prior:read(file);
  assert.equal(verifyH913375State(old,{requireAfter:false}),'before');assert.throws(()=>verifyH913375State(old));
  assert.throws(()=>verifyH913375State(file=>file===hp?prior:read(file)));
  assert.throws(()=>verifyH913375State(file=>file==='src/utils/bibliographySupplement.js'?Buffer.concat([read(file),Buffer.from('\n')]):read(file)));
});
test('all 10069 owner routes/calendar stable; only target host becomes collection, leaving all 25 adult reverse visit records',()=>{
  const I=parse(read('normalized_data/insects.csv')),N=parse(read('normalized_data/general_notes.csv'));
  const convert=H=>Object.values(convertNormalizedDataToStandardFormat(I,H,N)).flat(),a=convert(oldRows),b=convert(newRows);
  assert.equal(a.length,10069);assert.equal(b.length,10069);
  const roles=i=>(i.hostPlantsDetailed||[]).map(r=>[r.recordId,r.name,getPlantRecordRole(r),getFoodWebPlantRole(r,r.name)]);
  let modified=0,total=0;for(let j=0;j<a.length;j++){const p=a[j],q=b[j],x=roles(p),y=roles(q);total+=x.length;
    assert.equal(p.id,q.id);assert.equal(buildInsectPath(p,'ja'),buildInsectPath(q,'ja'));assert.equal(buildInsectPath(p,'en'),buildInsectPath(q,'en'));assert.deepEqual(getInsectSeasonMonths(p),getInsectSeasonMonths(q));assert.equal(getInsectSeasonText(p),getInsectSeasonText(q));assert.deepEqual(parseInsectDetailSeason([getInsectSeasonText(p)]),parseInsectDetailSeason([getInsectSeasonText(q)]));
    if(p.id!==f.beforeRow.insect_id){assert.deepEqual(p,q);continue;}modified++;
    const k=x.findIndex(r=>r[0]===f.beforeRow.record_id);assert.ok(k>=0);
    assert.deepEqual(y,x.map((r,i)=>i===k?[r[0],r[1],'collection',null]:r));
    assert.deepEqual(q.hostPlantsDetailed.filter((_,i)=>i!==k),p.hostPlantsDetailed.filter((_,i)=>i!==k));
    assert.equal(x.length,11);assert.equal(y.length,11);
    const count=r=>Object.fromEntries([...new Set(r.map(z=>z[2]))].sort().map(role=>[role,r.filter(z=>z[2]===role).length]));
    assert.deepEqual(count(x),f.ownerBefore);assert.deepEqual(count(y),f.ownerAfter);
    assert.equal(q.hostPlantsDetailed[k].observationType,'摂食未確認');assert.equal(q.hostPlantsDetailed[k].plantPart,'葉');assert.equal(q.hostPlantsDetailed[k].lifeStage,'幼虫');assert.equal(q.hostPlantsDetailed[k].reference,f.afterRow.reference);
    assert.equal(q.hostPlantsDetailed[k].notes,f.afterRow.notes);
  }
  assert.equal(modified,1);assert.equal(total,f.count);
  const targetNames=['オオムラサキ'],normalizedTargets=new Set(targetNames.map(normalizePlantKey)),target=f.beforeRow.insect_id;
  const before=oldRows.filter(r=>r.plant_name==='オオムラサキ'),after=newRows.filter(r=>r.plant_name==='オオムラサキ');
  assert.equal(before.length,26);assert.equal(after.length,26);assert.deepEqual(before.filter(r=>r.record_id!==f.beforeRow.record_id),after.filter(r=>r.record_id!==f.beforeRow.record_id));
  assert.deepEqual(before.filter(r=>r.life_stage==='成虫').map(r=>r.record_id),f.adultVisitReverseIDs);
  for(const locale of ['ja','en']){
    const reverse=all=>classifyPlantInsects(all,{targetNames,normalizedTargets,locale,relationMembers:collectPlantRelationMembers({allInsects:all,normalizedTargets})}).map(x=>[x.id,x.hasHost,x.hasFlowerVisit,x.hasDeadLeaves,x.hasCollection,x.path]).sort((a,b)=>a[0].localeCompare(b[0]));
    const x=reverse(a),y=reverse(b);assert.equal(x.length,26);assert.equal(y.length,26);
    assert.deepEqual(x.filter(r=>r[0]!==target),y.filter(r=>r[0]!==target));
    assert.equal(x.filter(r=>r[2]).length,25);assert.equal(y.filter(r=>r[2]).length,25);
    const p=x.find(r=>r[0]===target),q=y.find(r=>r[0]===target);assert.deepEqual(p.slice(0,5),[target,true,false,false,false]);assert.deepEqual(q.slice(0,5),[target,false,false,false,true]);assert.equal(y.filter(r=>r[1]).length,0);assert.equal(p[5],q[5]);assert.equal(decodeURIComponent(q[5]),(locale==='en'?'/en':'')+'/moth/コエビガラスズメ/');
  }
});
