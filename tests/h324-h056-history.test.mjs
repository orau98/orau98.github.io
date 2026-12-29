import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Papa from 'papaparse';
import {createHash} from 'node:crypto';
import {projectWinter5Raw,readH324H056,projectH324H056Raw,projectH324H056Rows,verifyH324H056State,verifyH006170State,checkButterflyLarvae} from '../scripts/lib/shirozuHara.mjs';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {getFoodWebPlantRole} from '../src/utils/foodWebRelations.js';
import {getInsectSeasonMonths,getInsectSeasonText} from '../src/utils/insectDetailNotes.js';
import {buildInsectPath} from '../src/utils/insectSlug.js';
const read=f=>projectWinter5Raw(f,fs.readFileSync(new URL('../'+f,import.meta.url)));
const strict={strict:true},fixture=readH324H056(),sha=x=>createHash('sha256').update(x).digest('hex');
const parse=b=>{const p=Papa.parse(b.toString(),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
test('H324 and H056 are exact two-row conditional successors preserving H006170 and prior source states',()=>{
  assert.equal(verifyH324H056State(read),'after');assert.equal(verifyH006170State(read),'after');
  for(const [t,f] of Object.entries(fixture.tables)){
    const file='normalized_data/'+t+'.csv', publicFile='public/'+t+'.csv', actual=read(file), prior=projectH324H056Raw(file,actual,strict);
    assert.equal(sha(actual),f.rawAfterSHA);assert.equal(sha(prior),f.rawBeforeSHA);
    assert.deepEqual(read(publicFile),actual);assert.deepEqual(projectH324H056Raw(publicFile,actual,strict),prior);
    assert.equal(projectH324H056Raw(file,actual.toString(),strict),prior.toString());
    assert.deepEqual(Buffer.from(prior.toString().replace(f.lineBefore,f.lineAfter)),actual);
    const rows=parse(actual), old=parse(prior);assert.equal(rows.length,f.rowCount);assert.equal(old.length,f.rowCount);
    assert.equal(actual.toString().match(/\r\n/g).length,f.crlf);
    assert.deepEqual(projectH324H056Rows(rows,t,strict),old);
    assert.deepEqual(rows,old.map((r,i)=>i===f.rowIndex0?f.afterRow:r));
    assert.deepEqual(old[f.rowIndex0],f.beforeRow);
    assert.deepEqual(Object.keys(f.beforeRow).filter(k=>f.beforeRow[k]!==f.afterRow[k]),f.onlyChangedFields);
    if(t==='hostplants')assert.equal(rows.at(-1).record_id,'hostplant-006170');
    assert.deepEqual(projectH324H056Raw(file,prior,strict),prior);
    assert.deepEqual(projectH324H056Rows(old,t,strict),old);
  }
  assert.deepEqual(checkButterflyLarvae(),[]);assert.deepEqual(checkButterflyLarvae(true),[]);
  assert.equal(verifyH324H056State(read),'after');
});
test('H324/H056 gate rejects altered bytes, ordered rows, missing or duplicated rows, and mixed states',()=>{
  for(const [t,f] of Object.entries(fixture.tables)){
    const file='normalized_data/'+t+'.csv',actual=read(file),rows=parse(actual);
    for(const bad of [actual.subarray(0,-1),Buffer.concat([actual,Buffer.from('\n')]),Buffer.from(actual.toString().replace(f.lineAfter,f.lineAfter.replace(t==='insects'?'Luperini':'1980年','INVALID')))]){
      assert.throws(()=>projectH324H056Raw(file,bad,strict));assert.equal(projectH324H056Raw(file,bad),bad);
    }
    for(const bad of [rows.slice(1),[...rows,f.afterRow],[...rows].reverse(),rows.map((r,i)=>i===f.rowIndex0?{...r,notes:'改変'}:r)]){
      assert.throws(()=>projectH324H056Rows(bad,t,strict));assert.equal(projectH324H056Rows(bad,t),bad);
    }
  }
  const previous=f=>projectH324H056Raw(f,read(f));
  assert.equal(verifyH324H056State(previous,{requireAfter:false}),'before');assert.throws(()=>verifyH324H056State(previous));
  assert.throws(()=>verifyH324H056State(f=>f==='public/hostplants.csv'?previous(f):read(f)));
  assert.throws(()=>verifyH324H056State(f=>f.endsWith('/insects.csv')?previous(f):read(f)));
});
test('all owner identities, routes, calendar and host/food-web roles stay invariant',()=>{
  const it='normalized_data/insects.csv',ht='normalized_data/hostplants.csv',n=parse(read('normalized_data/general_notes.csv'));
  const convert=(i,h)=>Object.values(convertNormalizedDataToStandardFormat(parse(i),parse(h),n)).flat();
  const a=convert(projectH324H056Raw(it,read(it),strict),projectH324H056Raw(ht,read(ht),strict)),b=convert(read(it),read(ht));
  const roles=i=>(i.hostPlantsDetailed||[]).map(r=>[r.recordId,r.name,getPlantRecordRole(r),getFoodWebPlantRole(r,r.name)]);
  assert.equal(a.length,10069);assert.equal(b.length,10069);
  for(let i=0;i<a.length;i++){let p=a[i],q=b[i];assert.equal(p.id,q.id);assert.deepEqual(p.hostPlants,q.hostPlants);assert.deepEqual(roles(p),roles(q));assert.equal(buildInsectPath(p,'ja'),buildInsectPath(q,'ja'));assert.equal(buildInsectPath(p,'en'),buildInsectPath(q,'en'));assert.deepEqual(getInsectSeasonMonths(p),getInsectSeasonMonths(q));assert.equal(getInsectSeasonText(p),getInsectSeasonText(q));}
});
