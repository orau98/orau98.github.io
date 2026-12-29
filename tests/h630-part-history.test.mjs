import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import Papa from 'papaparse';
import {readH630Part,currentH630Part,projectShirozuWordingRaw,projectH630PartRaw,projectH630PartRows,beforeButterflyLarvaeRaw,beforeButterflyLarvaeRows,readButterflyLarvaeAudit,checkButterflyLarvae} from '../scripts/lib/shirozuHara.mjs';
import {readThreeSourceRole,projectThreeSourceRoleRaw,projectThreeSourceRoleRows} from '../scripts/lib/threeSourceRoleHistory.mjs';
import {normalizeHostRecord} from '../src/utils/hostRecord.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
const sha=x=>createHash('sha256').update(x).digest('hex');
const file='normalized_data/hostplants.csv',publicFile='public/hostplants.csv';
const read=x=>fs.readFileSync(new URL('../'+x,import.meta.url));
const parse=b=>{const p=Papa.parse(b.toString(),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};

test('H630 one-field correction round-trips current butterfly bytes and rows and older guards',()=>{
 const original=readH630Part();
 assert.equal(original.rowCount,22351);
 assert.equal(original.index,6328);
 const f=currentH630Part(), v4=readThreeSourceRole(), butterfly=readButterflyLarvaeAudit().tables.hostplants, live=projectShirozuWordingRaw(file,read(file),{strict:true}),rows=parse(live);
 assert.equal(sha(live),f.afterSHA);assert.equal(rows.length,f.rowCount);
 assert.deepEqual(f.before,original.before);assert.deepEqual(f.after,original.after);
 assert.equal(rows.findIndex(r=>r.record_id===f.after.record_id)+1,f.index);
 assert.equal(rows.filter(r=>r.record_id===f.after.record_id).length,1);
 assert.equal((live.toString().match(/\r\n/g)||[]).length,f.crlf);
 assert.deepEqual(read(publicFile),read(file));
 assert.deepEqual(projectShirozuWordingRaw(publicFile,read(publicFile),{strict:true}),live);
 assert.equal(f.beforeSHA,butterfly.after_sha256);assert.equal(f.beforeRowsSHA,butterfly.after_rows_sha256);
 const predecessor=projectH630PartRaw(file,live,{strict:true}),prior=projectH630PartRows(rows,'hostplants',{strict:true});
 assert.equal(sha(predecessor),f.beforeSHA);
 assert.deepEqual(projectH630PartRaw(publicFile,projectShirozuWordingRaw(publicFile,read(publicFile),{strict:true}),{strict:true}),predecessor);
 assert.deepEqual(prior,parse(predecessor));
 assert.deepEqual(projectH630PartRaw(file,predecessor,{strict:true}),predecessor);
 assert.deepEqual(projectH630PartRows(prior,'hostplants',{strict:true}),prior);
 assert.deepEqual(rows[f.index-1],f.after);assert.deepEqual(prior[f.index-1],f.before);
 assert.deepEqual(rows.filter((r,i)=>!Object.keys(r).every(k=>r[k]===prior[i][k])).map(r=>r.record_id),['hostplant-007250']);
 const butterflyPrior=beforeButterflyLarvaeRaw(file,live,{strict:true});
 assert.equal(sha(butterflyPrior),butterfly.before_sha256);
 assert.deepEqual(beforeButterflyLarvaeRows(rows,'hostplants',{strict:true}),parse(butterflyPrior));
 const earlier=projectThreeSourceRoleRaw(file,live,{strict:true});
 assert.equal(sha(earlier),v4.beforeSHA);
 assert.deepEqual(projectThreeSourceRoleRows(rows,'hostplants',{strict:true}),parse(earlier));
 assert.deepEqual(projectThreeSourceRoleRaw(publicFile,read(publicFile),{strict:true}),earlier);
 assert.deepEqual(projectThreeSourceRoleRaw(file,earlier,{strict:true}),earlier);
 assert.equal(projectH630PartRaw(file,earlier),earlier);
 assert.deepEqual(checkButterflyLarvae(),[]);assert.equal(sha(projectShirozuWordingRaw(file,read(file),{strict:true})),f.afterSHA);
});

test('H630 history rejects altered current successor; older guards fail closed',()=>{
 const f=currentH630Part(),live=projectShirozuWordingRaw(file,read(file),{strict:true}),rows=parse(live);
 const wrong=Buffer.from(live.toString().replace(f.rawAfterLine,f.rawAfterLine.replace(',,,,',',,根,,')));
 const unrelated=Buffer.concat([live,Buffer.from('\n')]);
 for(const x of [wrong,unrelated]){
  assert.throws(()=>projectH630PartRaw(file,x,{strict:true}));
  assert.throws(()=>beforeButterflyLarvaeRaw(file,x,{strict:true}));
  assert.throws(()=>projectThreeSourceRoleRaw(file,x,{strict:true}));
  assert.equal(projectH630PartRaw(file,x),x);
 }
 const wrongRows=rows.map((r,i)=>i===f.index-1?{...r,plant_part:'根'}:r);
 const unrelatedRows=rows.map((r,i)=>i===0?{...r,notes:r.notes+'tamper'}:r);
 for(const x of [wrongRows,unrelatedRows,rows.slice(1),[...rows,rows[0]],[...rows].reverse()]){
  assert.throws(()=>projectH630PartRows(x,'hostplants',{strict:true}));
  assert.throws(()=>beforeButterflyLarvaeRows(x,'hostplants',{strict:true}));
  assert.throws(()=>projectThreeSourceRoleRows(x,'hostplants',{strict:true}));
  assert.equal(projectH630PartRows(x,'hostplants'),x);
 }
});

test('H630 Komayumi retains host role, other two records unchanged',()=>{
 const f=currentH630Part(),rows=parse(projectShirozuWordingRaw(file,read(file),{strict:true})),prior=projectH630PartRows(rows,'hostplants',{strict:true});
 const current=rows.filter(r=>r.insect_id==='species-H630');
 assert.equal(current.length,3);
 assert.deepEqual(current.map(r=>r.plant_name).sort(),['コマユミ','ツルマサキ','マサキ'].sort());
 const before=normalizeHostRecord(f.before),after=normalizeHostRecord(f.after);
 assert.equal(getPlantRecordRole(before),'host');assert.equal(getPlantRecordRole(after),'host');
 assert.equal(before.plantPart,'葉');assert.equal(after.plantPart,'');
 for(const [name,part,obs] of [['マサキ','葉','飼育'],['ツルマサキ','葉・葉柄','野外（国内）']]){
  const row=current.find(r=>r.plant_name===name);
  assert.equal(row.plant_part,part);assert.equal(row.observation_type,obs);
  assert.deepEqual(row,prior.find(r=>r.record_id===row.record_id));
  assert.equal(getPlantRecordRole(normalizeHostRecord(row)),'host');
 }
});
