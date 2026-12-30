import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Papa from 'papaparse';
import {createHash} from 'node:crypto';
import {projectH913375Raw,readEsakii,projectEsakiiRaw,projectEsakiiRows,verifyEsakiiState,verifyWinter5State,verifyH324H056State,verifyH006170State,checkButterflyLarvae} from '../scripts/lib/shirozuHara.mjs';
import {bibliography,getBibliographyEntry} from '../src/utils/bibliography.js';
import {sourceLinks,getReferenceMeta,getCompactReferenceMeta,getReferenceMetaList,getSourceLink} from '../src/utils/sourceLinks.js';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {getHostPlantNoteCleanup,getPublicHostPlantNote} from '../src/utils/publicHostPlantNotes.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {getFoodWebPlantRole} from '../src/utils/foodWebRelations.js';
import {getInsectSeasonMonths,getInsectSeasonText,parseInsectDetailSeason} from '../src/utils/insectDetailNotes.js';
import {buildInsectPath} from '../src/utils/insectSlug.js';
import {normalizePlantKey} from '../src/utils/plantNameUtils.js';
import {classifyPlantInsects,collectPlantRelationMembers} from '../src/utils/plantInsectRelations.js';
const read=f=>projectH913375Raw(f,fs.readFileSync(new URL('../'+f,import.meta.url)));
const strict={strict:true},f=readEsakii(),h=f.host,b=f.bibliography,sha=x=>createHash('sha256').update(x).digest('hex');
const parse=raw=>{const p=Papa.parse(raw.toString(),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const rsha=r=>sha(JSON.stringify(Object.fromEntries(Object.keys(r).sort().map(k=>[k,r[k]]))));
const ht='normalized_data/hostplants.csv',hp='public/hostplants.csv',bt=b.file,current=read(ht),prior=projectEsakiiRaw(ht,current,strict),oldRows=parse(prior),newRows=parse(current),N=parse(read('normalized_data/general_notes.csv')),I=parse(read('normalized_data/insects.csv'));
test('two exact append-only source records and one book preserve Winter5 and all earlier history',()=>{
  assert.equal(verifyEsakiiState(read),'after');assert.equal(verifyWinter5State(read),'after');assert.equal(verifyH324H056State(read),'after');assert.equal(verifyH006170State(read),'after');
  assert.equal(sha(prior),h.beforeSHA);assert.equal(sha(current),h.afterSHA);assert.deepEqual(current,read(hp));assert.deepEqual(projectEsakiiRaw(hp,current,strict),prior);
  assert.equal(projectEsakiiRaw(ht,current.toString(),strict),prior.toString());assert.deepEqual(projectEsakiiRaw(ht,prior,strict),prior);
  assert.deepEqual(current,Buffer.concat([prior,Buffer.from(h.candidates.map(c=>c.rawAppendLine).join(''))]));
  assert.equal(oldRows.length,h.beforeRows);assert.equal(newRows.length,h.afterRows);assert.equal(prior.toString().match(/\r\n/g).length,h.beforeCRLF);assert.equal(current.toString().match(/\r\n/g).length,h.afterCRLF);
  assert.deepEqual(newRows,[...oldRows,...h.candidates.map(c=>c.row)]);assert.deepEqual(projectEsakiiRows(newRows,'hostplants',strict),oldRows);
  for(const c of h.candidates){assert.equal(getHostPlantNoteCleanup(c.row.notes).note,c.row.notes);assert.equal(getPublicHostPlantNote(c.row.notes,c.row.plant_name),c.row.notes);}
  assert.equal(new Set(newRows.map(r=>r.record_id)).size,newRows.length);assert.equal(oldRows.at(-1).record_id,'hostplant-006170');
  const bib=read(bt),oldBib=projectEsakiiRaw(bt,bib,strict);assert.equal(sha(bib),b.afterSHA);assert.equal(sha(oldBib),b.beforeSHA);
  assert.deepEqual(bib,Buffer.from(oldBib.toString().slice(0,-3)+b.rawAppend+'];\n'));
  assert.deepEqual(checkButterflyLarvae(),[]);assert.deepEqual(checkButterflyLarvae(true),[]);assert.deepEqual(read(ht),current);assert.deepEqual(read(bt),bib);
});
test('paired state gate rejects partial append, tampered raw/ordered rows, bad book and mixed mirrors',()=>{
  for(const raw of [current.subarray(0,-1),Buffer.concat([current,Buffer.from('\n')]),Buffer.concat([prior,Buffer.from(h.candidates[0].rawAppendLine)]),Buffer.from(current.toString().replace(h.candidates[0].rawAppendLine,h.candidates[0].rawAppendLine.replace('摂食未確認','野外（国内）')))]){
    assert.throws(()=>projectEsakiiRaw(ht,raw,strict));assert.equal(projectEsakiiRaw(ht,raw),raw);
  }
  for(const a of [newRows.slice(1),[...newRows,h.candidates[0].row],[...newRows].reverse(),newRows.slice(0,-1),[...oldRows,{...h.candidates[0].row,notes:'改変'},h.candidates[1].row]]){
    assert.throws(()=>projectEsakiiRows(a,'hostplants',strict));assert.equal(projectEsakiiRows(a,'hostplants'),a);
  }
  const old=f=>projectEsakiiRaw(f,read(f));
  assert.equal(verifyEsakiiState(old,{requireAfter:false}),'before');assert.throws(()=>verifyEsakiiState(old));
  assert.throws(()=>verifyEsakiiState(file=>file===hp?prior:read(file)));assert.throws(()=>verifyEsakiiState(file=>file===bt?old(file):read(file)));
  assert.throws(()=>projectEsakiiRaw(bt,Buffer.concat([read(bt),Buffer.from('\n')]),strict));
  assert.throws(()=>projectEsakiiRaw(bt,Buffer.from(read(bt).toString().replace(b.appendObject.pageLinks['p. 514'],'https://invalid.example/')),strict));
});
test('all 5564 preexisting source outputs and 900 book entries exact; new p514 resolves only the verified first-volume page',()=>{
  const expected=f.sourceLinkPredecessor;assert.equal(bibliography.length,expected.bibliographyCount+1);
  assert.deepEqual(bibliography.at(-1),b.appendObject);
  const prevBib=bibliography.slice(0,-1);assert.equal(sha(JSON.stringify(prevBib)),expected.bibliographySHA);
  const refs=new Set([...oldRows,...N].map(x=>x.reference).filter(Boolean));for(const n of N)if(n.reference&&n.page)refs.add(n.reference+' p. '+n.page);
  assert.equal(refs.size,expected.actualRefsCount);
  for(const r of [...refs])for(const x of r.split(/[;；]/))if(x.trim())refs.add(x.trim());
  for(const x of Object.keys(sourceLinks))refs.add(x);for(const x of prevBib){refs.add(x.key);refs.add(x.title);}
  const keys=[...refs].sort(),values=keys.map(x=>[x,getReferenceMeta(x),getCompactReferenceMeta(x),getReferenceMetaList(x),getReferenceMetaList(x,{compact:true}),getSourceLink(x)]);
  assert.equal(keys.length,expected.sampleCount);assert.equal(sha(JSON.stringify(keys)),expected.keysSHA);assert.equal(sha(JSON.stringify(values)),expected.outputsSHA);
  const ref='日本産蛾類大図鑑 第1巻 p. 514',link='https://dl.ndl.go.jp/pid/12602181/1/261';
  assert.equal(getSourceLink(ref),link);assert.equal(getCompactReferenceMeta(ref).location,'p. 514');
  assert.equal(getReferenceMeta(ref).key,b.appendObject.key+' p. 514');assert.equal(getReferenceMetaList([ref,ref]).length,1);
  assert.equal(getSourceLink('日本産蛾類大図鑑 第1巻 p. 515'),b.appendObject.url);assert.equal(getSourceLink('日本産蛾類大図鑑 第2巻 p. 514'),null);
  assert.deepEqual(getBibliographyEntry(b.appendObject.key),b.appendObject);
});
test('all owners retain routes/calendar and unrelated records; Gymnoscelis gets one collection-only and one larval flower-feeding entry with exact reverse roles',()=>{
  assert.deepEqual(I.find(i=>i.insect_id===f.owner.insect_id),f.owner);
  const previousH=oldRows.filter(r=>r.insect_id===f.owner.insect_id),previousN=N.filter(r=>r.insect_id===f.owner.insect_id);
  assert.deepEqual(previousH.map(r=>[r.record_id,rsha(r),r.plant_name,r.observation_type,r.life_stage]),f.ownerH);
  assert.deepEqual(previousN.map(r=>[r.record_id,rsha(r)]),f.ownerN);
  const convert=H=>Object.values(convertNormalizedDataToStandardFormat(I,H,N)).flat(),a=convert(oldRows),z=convert(newRows);
  assert.equal(a.length,10069);assert.equal(z.length,10069);
  const roles=i=>(i.hostPlantsDetailed||[]).map(r=>[r.recordId,r.name,getPlantRecordRole(r),getFoodWebPlantRole(r,r.name)]);
  let modified=0,total=0;for(let j=0;j<a.length;j++){const p=a[j],q=z[j];assert.equal(p.id,q.id);assert.equal(buildInsectPath(p,'ja'),buildInsectPath(q,'ja'));assert.equal(buildInsectPath(p,'en'),buildInsectPath(q,'en'));assert.deepEqual(getInsectSeasonMonths(p),getInsectSeasonMonths(q));assert.equal(getInsectSeasonText(p),getInsectSeasonText(q));assert.deepEqual(parseInsectDetailSeason([getInsectSeasonText(p)]),parseInsectDetailSeason([getInsectSeasonText(q)]));total+=roles(p).length;
    if(p.id!==f.owner.insect_id){assert.deepEqual(p,q);continue;}
    modified++;const x=roles(p),y=roles(q);assert.deepEqual(y.slice(0,-2),x);assert.deepEqual(q.hostPlantsDetailed.slice(0,-2),p.hostPlantsDetailed);
    assert.deepEqual(y.slice(-2),[[h.candidates[0].row.record_id,'センニンソウ','collection',null],[h.candidates[1].row.record_id,'タラノキ','host','host']]);
    const count=(r,role)=>r.filter(i=>i[2]===role).length;assert.equal(count(x,'host'),9);assert.equal(count(y,'host'),10);assert.equal(count(x,'collection'),0);assert.equal(count(y,'collection'),1);assert.equal(count(x,'flower'),3);assert.equal(count(y,'flower'),3);
    for(const [i,c] of h.candidates.entries()){const row=q.hostPlantsDetailed.at(i-2);assert.equal(row.observationType,c.row.observation_type);assert.equal(row.lifeStage,'幼虫');assert.equal(row.plantPart,c.row.plant_part);assert.equal(getSourceLink(row.reference),b.appendObject.pageLinks['p. 514']);}
  }assert.equal(modified,1);assert.equal(total,h.beforeRows);
  for(const locale of ['ja','en'])for(const [i,c] of h.candidates.entries()){
    const plant=c.row.plant_name,ylist=JSON.parse(read('normalized_data/ylist-lite.json'));
    const targetNames=[plant,...Object.entries(ylist.aliasToCanonical).filter(([,canonical])=>canonical===plant).map(([name])=>name)],normalizedTargets=new Set(targetNames.map(normalizePlantKey));
    const reverse=all=>classifyPlantInsects(all,{targetNames,normalizedTargets,locale,relationMembers:collectPlantRelationMembers({allInsects:all,normalizedTargets})}).map(x=>[x.id,x.hasHost,x.hasFlowerVisit,x.hasDeadLeaves,x.hasCollection,x.path]).sort((a,b)=>a[0].localeCompare(b[0]));
    const x=reverse(a),y=reverse(z),id=f.owner.insect_id;
    // The source-plan reverse counts are physical rows; the UI deduplicates two existing タラノキ owners.
    assert.equal(oldRows.filter(r=>r.plant_name===plant).length,f.reverseCounts[plant].before);assert.equal(newRows.filter(r=>r.plant_name===plant).length,f.reverseCounts[plant].after);
    const oldDistinct=new Set(oldRows.filter(r=>r.plant_name===plant).map(r=>r.insect_id));const newDistinct=new Set(newRows.filter(r=>r.plant_name===plant).map(r=>r.insect_id));
    assert.equal(x.length,oldDistinct.size);assert.equal(y.length,newDistinct.size);assert.equal(y.length,x.length+1);
    assert.deepEqual(y.filter(x=>x[0]!==id),x);assert.equal(x.some(x=>x[0]===id),false);
    const q=y.find(x=>x[0]===id);assert.deepEqual(q.slice(0,5),[id,i===1,false,false,i===0]);
    assert.equal(decodeURIComponent(q[5]),(locale==='en'?'/en':'')+'/moth/ケブカチビナミシャク/');
  }
});
