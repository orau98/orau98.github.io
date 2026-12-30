import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Papa from 'papaparse';
import {createHash} from 'node:crypto';
import {projectI6Raw,readI21542,projectI21542Raw,projectI21542Rows,verifyI21542State,verifyH913375State,verifyEsakiiState,verifyWinter5State,verifyH324H056State,checkButterflyLarvae} from '../scripts/lib/shirozuHara.mjs';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {getFoodWebPlantRole} from '../src/utils/foodWebRelations.js';
import {getInsectSeasonMonths,getInsectSeasonText} from '../src/utils/insectDetailNotes.js';
import {buildInsectPath} from '../src/utils/insectSlug.js';
const read=f=>projectI6Raw(f,fs.readFileSync(new URL('../'+f,import.meta.url)));
const it='normalized_data/insects.csv',ip='public/insects.csv',ht='normalized_data/hostplants.csv',nt='normalized_data/general_notes.csv',strict={strict:true};
const parse=b=>{const p=Papa.parse(b.toString(),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const sha=x=>createHash('sha256').update(x).digest('hex');
test('I21542 exact tribe-only successor and full predecessor inverse',()=>{
 const f=readI21542(),raw=read(it),prior=projectI21542Raw(it,raw,strict),rows=parse(raw),old=parse(prior);
 assert.equal(sha(raw),f.afterSHA);assert.equal(sha(prior),f.beforeSHA);assert.deepEqual(read(ip),raw);
 assert.deepEqual(projectI21542Raw(ip,raw,strict),prior);assert.equal(projectI21542Raw(it,raw.toString(),strict),prior.toString());
 assert.deepEqual(Buffer.from(prior.toString().replace(f.lineBefore,f.lineAfter)),raw);
 assert.equal(raw.toString().match(/\r\n/g).length,f.crlf);assert.equal(rows.length,10069);
 assert.deepEqual(projectI21542Rows(rows,'insects',strict),old);assert.deepEqual(rows,old.map((r,i)=>i===f.rowIndex0?f.afterRow:r));
 assert.deepEqual(old[f.rowIndex0],f.beforeRow);assert.deepEqual(Object.keys(f.beforeRow).filter(k=>f.beforeRow[k]!==f.afterRow[k]),['tribe']);
 assert.equal(verifyI21542State(read),'after');assert.equal(verifyH913375State(read),'after');assert.equal(verifyH324H056State(read),'after');
 assert.deepEqual(checkButterflyLarvae(),[]);assert.deepEqual(checkButterflyLarvae(true),[]);
});
test('I21542 strict inverse rejects tampered bytes, rows and mixed mirrors',()=>{
 const f=readI21542(),raw=read(it),rows=parse(raw),prior=projectI21542Raw(it,raw,strict),old=parse(prior);
 for(const b of [raw.subarray(0,-1),Buffer.concat([raw,Buffer.from('\n')]),Buffer.from(raw.toString().replace(f.lineAfter,f.lineAfter.replace('Miyalachnini','INVALID')))]){
  assert.throws(()=>projectI21542Raw(it,b,strict));assert.equal(projectI21542Raw(it,b),b);
 }
 for(const a of [rows.slice(1),[...rows,f.afterRow],[...rows].reverse(),rows.map((r,i)=>i===f.rowIndex0?{...r,notes:'INVALID'}:r)]){
  assert.throws(()=>projectI21542Rows(a,'insects',strict));assert.equal(projectI21542Rows(a,'insects'),a);
 }
 assert.deepEqual(projectI21542Raw(it,prior,strict),prior);assert.deepEqual(projectI21542Rows(old,'insects',strict),old);
 const oldReader=f=>projectI21542Raw(f,read(f));assert.equal(verifyI21542State(oldReader,{requireAfter:false}),'before');
 assert.throws(()=>verifyI21542State(oldReader));assert.throws(()=>verifyI21542State(f=>f===ip?prior:read(f)));
 const mixed=f=>f===ip?prior:read(f),mixedInverse=f=>f===it?prior:read(f),bad=Buffer.concat([raw,Buffer.from('invalid')]),corrupt=f=>f===ip?bad:read(f),corruptInverse=f=>f===it?bad:read(f),corruptBoth=f=>[it,ip].includes(f)?bad:read(f);
 for(const verify of [verifyI21542State,verifyH913375State,verifyEsakiiState,verifyWinter5State,verifyH324H056State]){
  for(const reader of [mixed,mixedInverse,corrupt,corruptInverse,corruptBoth])assert.throws(()=>verify(reader));
 }
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'i21542-mirror-'));
 try{
  for(const f of ['data/source_audits/shirozu-hara-1960-1962.json',it,ip,ht,'public/hostplants.csv',nt,'public/general_notes.csv','src/utils/bibliographySupplement.js']){
   const dest=path.join(d,f);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,mixed(f));
  }
  assert.throws(()=>checkButterflyLarvae(false,d),/mirror mismatch/i);
 }finally{fs.rmSync(d,{recursive:true,force:true});}
});
test('I21542 preserves all species owners, routes, season notes and foodweb roles',()=>{
 const f=readI21542(),raw=read(it),prior=projectI21542Raw(it,raw,strict),h=parse(read(ht)),n=parse(read(nt));
 const convert=i=>new Map(Object.values(convertNormalizedDataToStandardFormat(parse(i),h,n)).flat().map(r=>[r.id,r]));
 const a=convert(prior),b=convert(raw),roles=i=>(i.hostPlantsDetailed||[]).map(r=>[r.recordId,r.name,getPlantRecordRole(r),getFoodWebPlantRole(r,r.name)]);
 assert.equal(a.size,10069);assert.equal(b.size,10069);assert.deepEqual([...a.keys()].sort(),[...b.keys()].sort());
 for(const [id,p] of a){const q=b.get(id);assert.deepEqual(p.hostPlants,q.hostPlants);assert.deepEqual(roles(p),roles(q));
  assert.equal(buildInsectPath(p,'ja'),buildInsectPath(q,'ja'));assert.equal(buildInsectPath(p,'en'),buildInsectPath(q,'en'));
  assert.deepEqual(getInsectSeasonMonths(p),getInsectSeasonMonths(q));assert.equal(getInsectSeasonText(p),getInsectSeasonText(q));
 }
 assert.equal(h.filter(r=>r.insect_id===f.id).length,2);assert.equal(n.filter(r=>r.insect_id===f.id).length,1);
});
