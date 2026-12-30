import {projectCryptocephalusScopeRaw} from '../scripts/lib/cryptocephalusScopeHistory.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Papa from 'papaparse';
import {createHash} from 'node:crypto';
import {readI6,projectI6Raw,projectI6Rows,verifyI6State,verifyI21542State,verifyH913375State,verifyEsakiiState,verifyWinter5State,verifyH324H056State,checkButterflyLarvae} from '../scripts/lib/shirozuHara.mjs';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {getFoodWebPlantRole} from '../src/utils/foodWebRelations.js';
import {getInsectSeasonMonths,getInsectSeasonText} from '../src/utils/insectDetailNotes.js';
import {buildInsectPath} from '../src/utils/insectSlug.js';
const read=f=>projectCryptocephalusScopeRaw(f,fs.readFileSync(new URL('../'+f,import.meta.url)));
const it='normalized_data/insects.csv',ip='public/insects.csv',ht='normalized_data/hostplants.csv',nt='normalized_data/general_notes.csv',strict={strict:true};
const parse=b=>{const p=Papa.parse(b.toString(),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const sha=x=>createHash('sha256').update(x).digest('hex');
test('I6 exact eleven classification successors with sealed whole inverse and predecessor guards',()=>{
 const f=readI6(),raw=read(it),prior=projectI6Raw(it,raw,strict),rows=parse(raw),old=parse(prior);
 assert.equal(sha(raw),f.afterSHA);assert.equal(sha(prior),f.beforeSHA);assert.deepEqual(read(ip),raw);assert.deepEqual(projectI6Raw(ip,raw,strict),prior);
 assert.equal(projectI6Raw(it,raw.toString(),strict),prior.toString());assert.equal(raw.toString().match(/\r\n/g).length,f.crlf);
 let rebuilt=prior.toString();for(const c of f.changes){assert.equal(old[c.rowIndex0].insect_id,c.id);rebuilt=rebuilt.replace(c.beforeLine,c.afterLine);}
 assert.deepEqual(Buffer.from(rebuilt),raw);
 const changes=new Map(f.changes.map(c=>[c.rowIndex0,c]));assert.deepEqual(rows,old.map((r,i)=>changes.get(i)?.afterRow??r));
 assert.deepEqual(projectI6Rows(rows,'insects',strict),old);assert.equal(rows.length,10069);
 for(const c of f.changes){assert.deepEqual(old[c.rowIndex0],c.beforeRow);assert.deepEqual(Object.keys(c.beforeRow).filter(k=>c.beforeRow[k]!==c.afterRow[k]),['subfamily','subfamily_jp','tribe','tribe_jp']);}
 assert.equal(rows.find(r=>r.insect_id==='species-21542').tribe,'Miyalachnini');
 assert.equal(verifyI6State(read),'after');assert.equal(verifyI21542State(read),'after');assert.equal(verifyH913375State(read),'after');
 assert.deepEqual(checkButterflyLarvae(),[]);assert.deepEqual(checkButterflyLarvae(true),[]);
});
test('I6 rejects modified/partial rows and mirror mismatch through all old and current state guards',()=>{
 const f=readI6(),raw=read(it),rows=parse(raw),prior=projectI6Raw(it,raw,strict),old=parse(prior);
 for(const c of f.changes){
 const b=Buffer.from(raw.toString().replace(c.afterLine,c.beforeLine));assert.throws(()=>projectI6Raw(it,b,strict));assert.equal(projectI6Raw(it,b),b);assert.throws(()=>verifyI6State(f=>[it,ip].includes(f)?b:read(f)));
 const a=rows.map((r,i)=>i===c.rowIndex0?c.beforeRow:r);assert.throws(()=>projectI6Rows(a,'insects',strict));assert.equal(projectI6Rows(a,'insects'),a);
 }
 assert.throws(()=>projectI6Raw(it,raw.subarray(0,-1),strict));assert.throws(()=>projectI6Rows([...rows].reverse(),'insects',strict));assert.deepEqual(projectI6Rows(old,'insects',strict),old);
 const previous=f=>projectI6Raw(f,read(f));assert.equal(verifyI6State(previous,{requireAfter:false}),'before');assert.throws(()=>verifyI6State(previous));
 for(const verify of [verifyI6State,verifyI21542State,verifyH913375State,verifyEsakiiState,verifyWinter5State,verifyH324H056State]){
  for(const file of [it,ip]){assert.throws(()=>verify(f=>f===file?prior:read(f)));assert.throws(()=>verify(f=>f===file?Buffer.concat([raw,Buffer.from('INVALID')]):read(f)));}
  assert.throws(()=>verify(f=>[it,ip].includes(f)?Buffer.concat([raw,Buffer.from('INVALID')]):read(f)));
 }
});
test('I6 exact hierarchy grouping changes while every owner, reverse foodweb relation, canonical route, and season stays',()=>{
 const f=readI6(),raw=read(it),prior=projectI6Raw(it,raw,strict),h=parse(read(ht)),n=parse(read(nt)),prev=parse(prior),next=parse(raw),ids=new Set(f.changes.map(c=>c.id));
 const convert=i=>new Map(Object.values(convertNormalizedDataToStandardFormat(i,h,n)).flat().map(r=>[r.id,r]));
 const a=convert(prev),b=convert(next),roles=i=>(i.hostPlantsDetailed||[]).map(r=>[r.recordId,r.name,getPlantRecordRole(r),getFoodWebPlantRole(r,r.name)]);
 assert.equal(a.size,10069);assert.equal(b.size,10069);assert.deepEqual([...a.keys()].sort(),[...b.keys()].sort());
 for(const [id,p] of a){const q=b.get(id);assert.deepEqual(p.hostPlants,q.hostPlants);assert.deepEqual(roles(p),roles(q));
  assert.equal(buildInsectPath(p,'ja'),buildInsectPath(q,'ja'));assert.equal(buildInsectPath(p,'en'),buildInsectPath(q,'en'));
  assert.deepEqual(getInsectSeasonMonths(p),getInsectSeasonMonths(q));assert.equal(getInsectSeasonText(p),getInsectSeasonText(q));
 }
 const count=(rows,subfamily,tribe)=>rows.filter(r=>r.family==='Crambidae'&&r.subfamily===subfamily&&r.tribe===tribe).length;
 const outside=rows=>rows.filter(r=>r.family!=='Crambidae'&&r.subfamily==='Pyraustinae'&&r.tribe==='Spilomelini');
 assert.equal(outside(prev).length,1);assert.deepEqual(outside(next),outside(prev));assert.equal(outside(prev)[0].insect_id,'species-2477');assert.deepEqual(prev.find(r=>r.insect_id==='species-2477'),next.find(r=>r.insect_id==='species-2477'));
 assert.equal(count(prev,'Pyraustinae','Spilomelini'),236);assert.equal(count(next,'Pyraustinae','Spilomelini'),225);
 assert.equal(count(prev,'Spilomelinae','Margaroniini'),0);assert.equal(count(next,'Spilomelinae','Margaroniini'),1);
 assert.equal(count(prev,'Spilomelinae','Herpetogrammatini'),0);assert.equal(count(next,'Spilomelinae','Herpetogrammatini'),10);
 assert.equal(h.filter(r=>ids.has(r.insect_id)).length,41);assert.equal(n.filter(r=>ids.has(r.insect_id)).length,0);
});
