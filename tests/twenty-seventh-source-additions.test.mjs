import {readNH29Audit,projectNH29PriorBib,projectNH29PriorBibEntry} from '../scripts/lib/nh29History.mjs';
import {projectPlantSpecimenRead} from './helpers/plantNonblank97History.mjs';
import {projectRole15PriorRaw} from '../scripts/lib/role15History.mjs';
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import Papa from 'papaparse';
import {readLaterSourceAudit,projectLaterPriorRows,projectLaterPriorRaw,projectLaterPriorBib,projectLaterPriorBibEntry} from '../scripts/lib/laterSourceHistory.mjs';
import {getBibliographyEntry} from '../src/utils/bibliography.js';
import {getSourceLink,getReferenceMeta} from '../src/utils/sourceLinks.js';
import {buildInsectDetailNotes,getInsectSeasonMonths} from '../src/utils/insectDetailNotes.js';
import {normalizeHostRecord} from '../src/utils/hostRecord.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url));
const sha=x=>createHash('sha256').update(x).digest('hex');
const canon=x=>JSON.stringify(x,Object.keys(x).sort());
const parse=b=>{const r=Papa.parse(b.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(r.errors,[]);return r.data;};
const audit=readLaterSourceAudit();
const successor=readNH29Audit();
function assertHistoricalSourceLink(cite, source, id) {
 const current=getSourceLink(cite);
 if(current===source.href)return;
 // The previous source used a non-exact article URL. A later verified
 // locator may replace only that fallback; the historical article URL
 // remains exact and the new page link is independently sealed.
 const p=successor.bibliography.patches.find(x=>x.key===source.key);
 assert.ok(p && source.exact===false && source.href===p.before_entry.url, id);
 assert.equal(p.before_entry.pageLinks?.[source.loc],undefined,id);
 assert.equal(cite,p.key+' '+source.loc,id);
 assert.ok(p.added[source.loc],id);
 assert.equal(current,p.added[source.loc],id);
}

test('29 exact additions append only, preserve all existing raw rows and public mirrors',()=>{
 let count=0;
 for(const [table,f] of Object.entries(audit.tables)){
  const latest=read('normalized_data/'+table+'.csv');
  if(table!=='plant_profiles')assert.deepEqual(latest,read('public/'+table+'.csv'));
  const priorPlant=projectPlantSpecimenRead('normalized_data/'+table+'.csv',latest);
  const raw=projectRole15PriorRaw(priorPlant,table,{strict:true});
  assert.equal(sha(raw),f.after_sha256);
  const prior=projectLaterPriorRaw(raw,table,{strict:true});
  assert.equal(sha(prior),f.before_sha256);
  const rows=parse(raw),old=parse(prior);assert.equal(rows.length,f.after_count);assert.equal(old.length,f.before_count);
  assert.deepEqual(projectLaterPriorRows(rows,table,{strict:true}),old);
  assert.deepEqual(rows.slice(0,f.before_count),old);
  const ids=new Map(rows.map(x=>[x[f.id_key],x]));assert.equal(ids.size,rows.length);
  for(const r of f.rows){count++;assert.equal(r.before,null);assert.deepEqual(ids.get(r.id),r.after);assert.equal(sha(canon(r.after)),r.after_sha);assert.ok(!old.some(x=>x[f.id_key]===r.id));}
  if(f.rows.length){
   const first=f.rows[0];
   assert.throws(()=>projectLaterPriorRaw(Buffer.concat([raw,Buffer.from('\n')]),table,{strict:true}));
   assert.throws(()=>projectLaterPriorRows([...rows,first.after],table,{strict:true}));
   const removed=rows.filter(r=>r[f.id_key]!==first.id);
   if(f.rows.length>1)assert.throws(()=>projectLaterPriorRows(removed,table,{strict:true}));
   else assert.deepEqual(projectLaterPriorRows(removed,table,{strict:true}),old);
   const bad=old.map((r,i)=>i? r : {...r, [table==='hostplants'?'notes':'content']:'改変'});
   assert.throws(()=>projectLaterPriorRows(bad,table,{strict:true}));
  }
 }
 assert.equal(count,29);
 assert.equal(audit.tables.general_notes.rows.length,28);
 assert.equal(audit.tables.hostplants.rows.length,1);
});

test('14 source entries and exact six locator-only extensions preserve all old metadata',()=>{
 const f=audit.bibliography,raw=projectNH29PriorBib(f.file,read(f.file),{strict:true});
 assert.equal(sha(raw),f.after_sha256);
 assert.equal(sha(projectLaterPriorBib(f.file,raw,{strict:true})),f.before_sha256);
 assert.throws(()=>projectLaterPriorBib(f.file,Buffer.concat([raw,Buffer.from(' ')]),{strict:true}));
 assert.equal(f.additions.length,14);assert.equal(f.patches.length,6);
 for(const e of f.additions){assert.deepEqual(projectNH29PriorBibEntry(getBibliographyEntry(e.key)),e,e.key);for(const [loc,url] of Object.entries(e.pageLinks||{}))assert.equal(getSourceLink(e.key+' '+loc),url,e.key+' '+loc);}
 for(const p of f.patches){
  const e=projectNH29PriorBibEntry(getBibliographyEntry(p.key));assert.deepEqual(e,p.after_entry,p.key);
  assert.deepEqual(projectLaterPriorBibEntry(e),p.before_entry,p.key);
  for(const [loc,url] of Object.entries(p.before_entry.pageLinks||{}))assert.equal(getSourceLink(p.key+' '+loc),url);
  for(const [loc,url] of Object.entries(p.added))assert.equal(getSourceLink(p.key+' '+loc),url);
 }
});

test('distribution records retain exact source locations, never invent season or feeding',()=>{
 const expected=new Map(audit.sourceResolution.results.map(r=>[r.id,r]));
 for(const {after:r} of audit.tables.general_notes.rows){
  const source=expected.get(r.record_id);assert.ok(source);
  const insect={generalNotes:[{...r,type:r.note_type}]};
  const d=buildInsectDetailNotes(insect);
  if(r.note_type==='分布') {
   const cite=r.reference.endsWith(source.loc)?r.reference:r.reference+' '+source.loc;
   assert.deepEqual(d.distributionNotes,[{content:r.content,sources:[cite]}],r.record_id);
   assert.deepEqual(getInsectSeasonMonths(insect),[],r.record_id);
   assertHistoricalSourceLink(cite,source,r.record_id);
  } else {
   assert.equal(r.record_id,'note-kohama2020-H303-duranta-cultivar');
   assert.match(r.content,/成虫17頭.*3頭が葉を摂食/);
   assert.match(r.content,/亜種同定は明記されていない/);
   assert.equal(getSourceLink(r.reference),source.href);
  }
 }
 const eia='kyushu-defense-bureau-2023-mageshima-eia';
 assert.equal(getSourceLink(eia+' p. 資6-11-8'),'https://www.mod.go.jp/rdb/kyushu/contract/construction/kumamoto/hyoukasyo/pdf/hyoukasyo_094.pdf#page=10');
 assert.equal(getReferenceMeta(eia+' p. 資6-11-8').key,eia+' p. 資6-11-8');
 assert.notEqual(getReferenceMeta(eia+' p. 資6-11-99').key,eia+' p. 資6-11-8');
 assert.equal(getSourceLink(eia+' p. 資6-11-99'),null);
 assert.equal(getSourceLink('日本産カミキリ大図鑑 p. 254'),null);
 const host=audit.tables.hostplants.rows[0].after;assert.equal(host.plant_name,'タイワンウオクサギ');assert.equal(host.plant_family,'シソ科');assert.equal(host.plant_part,'葉');assert.equal(host.life_stage,'幼虫');assert.match(host.notes,/Premna corymbosa var\. obtusifolia/);
 assert.equal(getPlantRecordRole(normalizeHostRecord(host)),'host');
 assert.equal(getSourceLink(host.reference),expected.get(host.record_id).href);
});
