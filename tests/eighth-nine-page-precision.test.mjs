import {projectNinthPriorRaw,projectNinthPriorBibliography} from './helpers/ninth-three-host-successor.mjs';
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getSourceLink,getReferenceMeta} from '../src/utils/sourceLinks.js';
import {projectEighthPriorRaw,projectEighthPriorBibliography,eighth,shaEighth} from './helpers/eighth-nine-page-successor.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const rows=raw=>toObjects(parseCsv(raw)).map(({__recordIndex,...r})=>r);
const canon=r=>JSON.stringify(r,Object.keys(r).sort());
test('nine verified printed page refinements preserve every independent host field and map to correct PDF page',()=>{
 const current=read('normalized_data/hostplants.csv');assert.equal(current,read('public/hostplants.csv'));const raw=projectNinthPriorRaw(current,'hostplants');
 assert.equal(shaEighth(raw),eighth.after_sha256);const before=projectEighthPriorRaw(raw,'hostplants',{strict:true});
 const prior=rows(before),actual=rows(raw);assert.equal(prior.length,eighth.row_count);assert.equal(actual.length,prior.length);
 const map=new Map(eighth.changes.map(c=>[c.id,c]));assert.equal(map.size,9);
 assert.deepEqual(actual,prior.map(r=>map.get(r.record_id)?.after||r));
 const a=new Map(actual.map(r=>[r.record_id,r])),b=new Map(prior.map(r=>[r.record_id,r]));
 for(const c of eighth.changes){
  assert.deepEqual(b.get(c.id),c.before);assert.equal(shaEighth(canon(c.before)),c.before_sha);
  assert.deepEqual(a.get(c.id),c.after);assert.equal(shaEighth(canon(c.after)),c.after_sha);
  assert.deepEqual(Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]),['reference']);
  assert.equal(getSourceLink(c.after.reference),c.resolved_url);
  assert.equal(getReferenceMeta(c.after.reference).key,c.after.reference);
  assert.throws(()=>projectEighthPriorRaw(raw.replace(c.corrected_text,c.original_text),'hostplants',{strict:true}));
 }
 assert.throws(()=>projectEighthPriorRaw(before,'hostplants',{strict:true}));
 assert.throws(()=>projectEighthPriorRaw(raw+'\n','hostplants',{strict:true}));
 assert.equal(getSourceLink('ga-tsushin-137-p183-togashi-exact'),'https://publ.moth.jp/tsushin/101-150/jhj137.pdf#page=7');
 assert.equal(getSourceLink('sugimoto-2017-yamatocallis p. 60'),'https://eprints.lib.hokudai.ac.jp/repo/huscap/all/67682/2%20Sugimoto1.pdf#page=23');
 assert.equal(getSourceLink('sasaki-et-al-2021-neoamphorophora p. 30'),'https://www.jstage.jst.go.jp/article/kontyu/24/2/24_240208/_pdf/-char/en#page=2');
});

test('exact six page-link entries preserve all prior bibliography bytes',()=>{
 for(const [path,f] of Object.entries(eighth.bibliography)){
  const raw=projectNinthPriorBibliography(path,read(path));assert.equal(shaEighth(raw),f.after_sha256);
  const prior=projectEighthPriorBibliography(path,raw,{strict:true});
  assert.equal(shaEighth(prior),f.before_sha256);
  assert.throws(()=>projectEighthPriorBibliography(path,prior,{strict:true}));
  assert.throws(()=>projectEighthPriorBibliography(path,raw+'\n',{strict:true}));
 }
});
