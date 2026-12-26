import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Papa from 'papaparse';
import {buildInsectDetailNotes,getInsectSeasonMonths} from '../src/utils/insectDetailNotes.js';
import {getSourceLink} from '../src/utils/sourceLinks.js';
import {readN8Audit} from '../scripts/lib/n8NextHistory.mjs';
import {readN12Audit} from '../scripts/lib/n12History.mjs';
import {readNH29Audit} from '../scripts/lib/nh29History.mjs';
import {readLaterSourceAudit} from '../scripts/lib/laterSourceHistory.mjs';
const read = p => fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const raw = Papa.parse(read('normalized_data/general_notes.csv'),{header:true,skipEmptyLines:true});
assert.deepEqual(raw.errors,[]);
const distribution = raw.data.filter(r=>r.note_type==='分布');
const successor=readNH29Audit(), latest=readN12Audit(), n8=readN8Audit();
const laterSources = new Map(readLaterSourceAudit().sourceResolution.results.map(r=>[r.id,r]));
for(const r of [...successor.sourceResolution.results,...latest.sourceResolution.results]){
 assert.ok(!laterSources.has(r.id),r.id);
 laterSources.set(r.id,{...r,loc:r.locator,exact:true});
}
const n8Patches=n8.steps.flatMap(s=>s.bibliography.patches).map(p=>({key:p.key,before_entry:p.before,added:Object.fromEntries(Object.entries(p.after.pageLinks).filter(([k])=>!(k in p.before.pageLinks)))}));
for(const step of n8.steps){
 for(const {after:r} of step.N.rows.filter(x=>x.after.note_type==='分布')){
  const entry=step.bibliography.additions.find(x=>x.entry.key===r.reference)?.entry??step.bibliography.patches.find(x=>x.key===r.reference)?.after;
  const loc='p. '+r.page;assert.ok(entry?.pageLinks?.[loc],r.record_id);
  assert.ok(!laterSources.has(r.record_id),r.record_id);laterSources.set(r.record_id,{key:r.reference,loc,href:entry.pageLinks[loc],exact:true});
 }
}
function assertSourceLink(citation,source,id){
 const current=getSourceLink(citation);
 if(current===source.href)return;
 // The exact approved successor may strengthen a historical non-exact URL
 // only when the old article URL stays unchanged and the new locator is sealed.
 const patch=[...successor.bibliography.patches,...latest.bibliography.patches,...n8Patches].find(x=>x.key===source.key);
 assert.ok(patch && source.exact===false && source.href===patch.before_entry.url,id);
 assert.equal(patch.before_entry.pageLinks?.[source.loc],undefined,id);
 assert.equal(citation,patch.key+' '+source.loc,id);
 assert.ok(patch.added[source.loc],id);
 assert.equal(current,patch.added[source.loc],id);
}
const firstTen = ['note-mishima2024-2928-shimane-first','note-kudo-sato2010-2954-rishiri-first','note-hirowatari2022-species-0941','note-jinbo2019-species-1231','note-isowa2012-H552-localities','note-komiya1983-H587-japan-first','note-tomura2026-2476-shikoku-first','note-kataoka2012-2613-matsuyama-voucher','note-matsumura1921-2613-kyoto-type','note-shibuya1929-2965-chichijima-original'];
test('every published distribution note is rendered intact, with its source page, not phenology',()=>{
 for(const id of firstTen) assert.ok(distribution.some(r=>r.record_id===id),id);
 for(const note of distribution){
  const insect={type:'moth',generalNotes:[{...note,type:note.note_type}]};
  const {distributionNotes,seasonRecords,ecologyNotes}=buildInsectDetailNotes(insect);
  const source=laterSources.get(note.record_id);
  const citation=source?(note.reference.endsWith(source.loc)?note.reference:note.reference+' '+source.loc):note.reference+' p. '+note.page;
  assert.deepEqual(distributionNotes,[{content:note.content,sources:[citation]}],note.record_id);
  // The later fixture records actual exact locators and the one private print
  // book with no public scan; never invent a hyperlink for that source.
  if(source)assertSourceLink(citation,source,note.record_id);
  else assert.ok(getSourceLink(citation),note.record_id);
  assert.deepEqual(seasonRecords,[],note.record_id);
  assert.deepEqual(ecologyNotes,[],note.record_id);
  assert.deepEqual(getInsectSeasonMonths(insect),[],note.record_id);
 }
});
test('independent locality records remain distinct; exact display duplicates merge only citations',()=>{
 const records=distribution.filter(r=>r.insect_id==='species-2613').map(r=>({...r,type:r.note_type}));
 assert.equal(records.length,2);
 const note={type:'分布',content:'2023年7月15日に採集された。',reference:'原著A',page:'1'};
 const result=buildInsectDetailNotes({type:'moth',generalNotes:[...records,note,{...note,reference:'原著B',page:'2'}, {...note,content:'2023年7月15日に採集された'}, {type:'出現時期',content:'5〜6月',reference:'図鑑'}]});
 assert.deepEqual(result.distributionNotes.slice(0,2).map(r=>r.content),records.map(r=>r.content));
 assert.deepEqual(result.distributionNotes.slice(2),[
  {content:note.content,sources:['原著A p. 1','原著B p. 2']},
  {content:'2023年7月15日に採集された',sources:['原著A p. 1']}
 ]);
 assert.deepEqual(result.seasonRecords.map(r=>r.content),['5〜6月']);
 assert.deepEqual(result.ecologyNotes,[]);
 assert.deepEqual(buildInsectDetailNotes({generalNotes:[{type:'分布',content:'不明'}]}).distributionNotes,[]);
});
