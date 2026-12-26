import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import Papa from 'papaparse';
import {createHash} from 'node:crypto';
import {getReferenceMeta,getSourceLink} from '../src/utils/sourceLinks.js';
import {getBibliographyEntry} from '../src/utils/bibliography.js';
import {projectFuture45PriorEntry} from './helpers/twenty-fourth-source-additions-successor.mjs';
import {projectHHBPriorRaw} from './helpers/eighteenth-hhb-successor.mjs';
import {projectMenippusPriorBib} from './helpers/nineteenth-menippus-successor.mjs';
import {newHosts,projectNewHostPriorRaw,projectNewHostPriorRows,projectNewHostPriorBib} from './helpers/seventeenth-new-host-successor.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url));
const rows=raw=>{const p=Papa.parse(raw.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const canon=r=>JSON.stringify(r,Object.keys(r).sort());
test('five source-qualified additions and one emergence note preserve every prior raw record',()=>{
 for(const [table,f] of Object.entries(newHosts.tables)){
  const current=read('normalized_data/'+table+'.csv');assert.deepEqual(current,read('public/'+table+'.csv'));const raw=projectHHBPriorRaw(current,table);assert.equal(sha(raw),f.after_sha256);
  const prev=rows(projectNewHostPriorRaw(raw,table,{strict:true})),curr=rows(raw);
  assert.equal(prev.length,f.before_count);assert.equal(curr.length,f.after_count);assert.deepEqual(projectNewHostPriorRows(curr,table),prev);
  const fixes=new Map(f.rows.filter(c=>c.before).map(c=>[c.id,c]));
  assert.deepEqual(curr,[...prev.map(r=>fixes.get(r.record_id)?.after??r),...f.rows.filter(c=>!c.before).map(c=>c.after)]);
  const m=new Map(curr.map(r=>[r.record_id,r]));assert.equal(m.size,curr.length);
  for(const c of f.rows){assert.equal(sha(canon(c.after)),c.after_sha);assert.deepEqual(m.get(c.id),c.after);if(c.before)assert.equal(sha(canon(c.before)),c.before_sha);else assert(!prev.some(r=>r.record_id===c.id||r.insect_id===c.after.insect_id));}
  assert.throws(()=>projectNewHostPriorRaw(Buffer.concat([raw,Buffer.from('\n')]),table,{strict:true}));
 }
});
test('original source links resolve exact locations and bibliographic titles',()=>{
 const path='src/utils/bibliographySupplement.js',b=projectMenippusPriorBib(path,read(path));assert.equal(sha(b),newHosts.bibliography.after_sha256);const before=projectNewHostPriorBib(path,b,{strict:true});assert.equal(sha(before),newHosts.bibliography.before_sha256);assert.throws(()=>projectNewHostPriorBib(path,Buffer.concat([b,Buffer.from('\n')]),{strict:true}));
 for(const [key,s] of Object.entries(newHosts.sources)){
  const e=projectFuture45PriorEntry(getBibliographyEntry(key));
  if(key==='owada-et-al-2006-imperial-palace-moths'){
   assert.deepEqual(e,{...s,pageLinks:{...s.pageLinks,
    'p. 41':'https://www.kahaku.go.jp/albums/abm.php?d=4889&f=abm00003976.pdf&n=43_37.pdf#page=5',
    'p. 42':'https://www.kahaku.go.jp/albums/abm.php?d=4889&f=abm00003976.pdf&n=43_37.pdf#page=6'}});
  }else assert.deepEqual(e,s);
 }
 for(const c of newHosts.tables.hostplants.rows){const a=c.after;assert.equal(getReferenceMeta(a.reference).key,a.reference);assert.match(getSourceLink(a.reference),/#page=(15|3|4)$/);assert.equal(a.life_stage,'幼虫');}
 const m=new Map(newHosts.tables.hostplants.rows.map(c=>[c.after.insect_id,c.after]));
 assert.deepEqual(['species-0605','species-0606','species-0607'].map(i=>m.get(i).observation_type),['野外（国内）','飼育','野外（国内）']);
 assert.equal(m.get('species-2583').plant_part,'');assert.equal(m.get('species-3137').plant_part,'花芽');
 const n=newHosts.tables.general_notes.rows[0].after;assert.equal(n.reference,'osada-2017-morophaga-formosana');assert.equal(n.page,'104');assert.match(n.content,/羽化した標本がDNAバーコーディングに用いられた/);
 assert.match(getBibliographyEntry(n.reference).title,/近似種/);assert.match(getSourceLink(n.reference+' p. '+n.page),/#page=2$/);
});
