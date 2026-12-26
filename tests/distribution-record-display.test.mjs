import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Papa from 'papaparse';
import {buildInsectDetailNotes,getInsectSeasonMonths} from '../src/utils/insectDetailNotes.js';
import {getSourceLink} from '../src/utils/sourceLinks.js';
import {readLaterSourceAudit} from '../scripts/lib/laterSourceHistory.mjs';
const read = p => fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const raw = Papa.parse(read('normalized_data/general_notes.csv'),{header:true,skipEmptyLines:true});
assert.deepEqual(raw.errors,[]);
const distribution = raw.data.filter(r=>r.note_type==='分布');
const laterSources = new Map(readLaterSourceAudit().sourceResolution.results.map(r=>[r.id,r]));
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
  if(source)assert.equal(getSourceLink(citation),source.href,note.record_id);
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
