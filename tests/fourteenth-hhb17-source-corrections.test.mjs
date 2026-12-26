import {projectMemo1PriorRaw,projectMemo1PriorBib} from './helpers/fifteenth-memo1-successor.mjs';
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import Papa from 'papaparse';
import {createHash} from 'node:crypto';
import {getReferenceMeta,getSourceLink} from '../src/utils/sourceLinks.js';
import {hhb17,projectFourteenthPriorRaw,projectFourteenthPriorHostRows,projectFourteenthPriorBibliography} from './helpers/fourteenth-hhb17-successor.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url));
const rows=raw=>{const p=Papa.parse(raw.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const canon=r=>JSON.stringify(r,Object.keys(r).sort());
test('exact H685 17-row source repair retains three lilies, restores 11 grass records and archives three unsupported attributions',()=>{
 const successor=read('normalized_data/hostplants.csv');assert.deepEqual(successor,read('public/hostplants.csv'));const raw=projectMemo1PriorRaw(successor,'hostplants',{strict:true});assert.equal(sha(raw),hhb17.raw_delta.after_sha256);
 const priorRaw=projectFourteenthPriorRaw(raw,'hostplants',{strict:true});assert.equal(sha(priorRaw),hhb17.raw_delta.before_sha256);
 const prev=rows(priorRaw),curr=rows(raw),map=new Map(hhb17.rows.map(c=>[c.id,c]));
 assert.equal(prev.length,22130);assert.equal(curr.length,22127);assert.equal(map.size,17);
 assert.deepEqual(curr,prev.flatMap(r=>map.has(r.record_id)?(map.get(r.record_id).after===null?[]:[map.get(r.record_id).after]):[r]));
 const current=new Map(curr.map(r=>[r.record_id,r]));assert.equal(current.size,curr.length);
 assert.deepEqual(projectFourteenthPriorHostRows(curr),prev);
 for(const c of hhb17.rows){
  assert.equal(sha(canon(c.before)),c.before_sha);
  if(c.after===null){assert(!current.has(c.id));continue;}
  assert.deepEqual(current.get(c.id),c.after);assert.equal(sha(canon(c.after)),c.after_sha);
  assert.equal(c.after.observation_type,'文献');assert.equal(c.after.plant_part,'葉');assert.equal(c.after.life_stage,'');
  assert.match(getReferenceMeta(c.after.reference).key,/^hamushi-notes-1 p\. [67]$/);
  assert.equal(getSourceLink(c.after.reference),'https://drive.google.com/file/d/1e828AdpP00JBpAh6PRgIJ-GARsns2sea/view');
 }
 assert.deepEqual(curr.filter(r=>r.insect_id==='species-H685').map(r=>r.plant_name),['オニユリ','テッポウユリ','カノコユリ']);
 assert.deepEqual(curr.filter(r=>r.insect_id==='species-H709').map(r=>r.plant_name),['メヒシバ','オイシバ','エノコログサ']);
 assert.deepEqual(curr.filter(r=>r.insect_id==='species-H711').map(r=>r.plant_name),['コムギ','カモジグサ']);
 assert.equal(JSON.parse(read('normalized_data/ylist-lite.json')).aliasToCanonical['キタヨシ'],'ヨシ');
 assert.throws(()=>projectFourteenthPriorRaw(priorRaw,'hostplants',{strict:true}));
 assert.throws(()=>projectFourteenthPriorRaw(Buffer.concat([raw,Buffer.from('\n')]),'hostplants',{strict:true}));
});
test('Memo1 printed page source links are exact and bibliography history projects without unrelated changes',()=>{
 for(const [path,f] of Object.entries(hhb17.bibliography)){
  const b=projectMemo1PriorBib(path,read(path),{strict:true});assert.equal(sha(b),f.after_sha256);const prior=projectFourteenthPriorBibliography(path,b,{strict:true});assert.equal(sha(prior),f.before_sha256);
 }
});
