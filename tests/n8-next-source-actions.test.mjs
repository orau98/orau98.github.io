import { projectJournalPriorFile } from '../scripts/lib/journalSourceHistory.mjs';
import {projectI4PriorRaw} from '../scripts/lib/i4History.mjs';
// Proposed tests/n8-next-source-actions.test.mjs; read-only design, not checkout edit.
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import Papa from 'papaparse';
import {readN8Audit,projectN8PriorRaw,projectN8PriorRows,projectN8PriorBib,projectN8PriorBibEntry} from '../scripts/lib/n8NextHistory.mjs';
import {getBibliographyEntry} from '../src/utils/bibliography.js';
import {getSourceLink} from '../src/utils/sourceLinks.js';
import {buildInsectDetailNotes,getInsectSeasonMonths,splitEcologyOccurrence} from '../src/utils/insectDetailNotes.js';
const read=p=>projectJournalPriorFile(p,fs.readFileSync(new URL('../'+p,import.meta.url)));
const sha=x=>createHash('sha256').update(x).digest('hex');
const parse=x=>{const p=Papa.parse(x.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const f=readN8Audit();const all=f.steps.flatMap(s=>s.N.rows);
test('N8 7 additions + 1 exact replacement, all four inverse boundaries and protected tables',()=>{
 const raw=read('normalized_data/general_notes.csv'),bib=read('src/utils/bibliographySupplement.js');
 assert.deepEqual(raw,read('public/general_notes.csv'));assert.equal(sha(raw),f.after.N);assert.equal(sha(bib),f.after.B);
 const old=projectN8PriorRaw(raw,'general_notes',{strict:true}),oldBib=projectN8PriorBib('src/utils/bibliographySupplement.js',bib,{strict:true});
 assert.equal(sha(old),f.before.N);assert.equal(sha(oldBib),f.before.B);
 const oldRows=parse(old),curr=parse(raw);assert.equal(curr.length,oldRows.length+7);
 assert.deepEqual(projectN8PriorRows(curr,'general_notes',{strict:true}),oldRows);
 assert.deepEqual(projectN8PriorRows(oldRows,'general_notes',{strict:true}),oldRows);
 assert.deepEqual(projectN8PriorRaw(old,'general_notes',{strict:true}),old);
 const replacements=new Map(all.filter(r=>r.before!==null).map(r=>[r.id,r.after]));
 assert.deepEqual(curr,[...oldRows.map(r=>replacements.get(r.record_id)||r),...all.filter(r=>r.before===null).map(r=>r.after)]);
 assert.equal(new Set(curr.map(r=>r.record_id)).size,curr.length);
 for(const [p,h] of Object.entries(f.protected)){
  const raw=read(p);
  const prior=p==='normalized_data/insects.csv'||p==='public/insects.csv'?projectI4PriorRaw(raw,'insects',{strict:true}):raw;
  assert.equal(sha(prior),h,p);
 }
 let n=old.toString('utf8'),b=oldBib.toString('utf8');
 for(const s of f.steps){
  assert.equal(sha(n),s.N.before_sha256);assert.equal(sha(b),s.bibliography.before_sha256);
  for(const r of s.N.rows){if(r.before===null)n+=r.corrected_text;else{assert.equal(n.split(r.original_text).length,2);n=n.replace(r.original_text,r.corrected_text);}}
  for(const p of s.bibliography.patches)b=b.replace(p.before_text,p.after_text);
  for(const a of s.bibliography.additions)b=b.slice(0,-3)+a.append_text+'];\n';
  assert.equal(sha(n),s.N.after_sha256);assert.equal(sha(b),s.bibliography.after_sha256);
  assert.deepEqual(projectN8PriorRaw(Buffer.from(n),'general_notes',{strict:true}),old);
  assert.deepEqual(projectN8PriorRows(parse(n),'general_notes',{strict:true}),oldRows);
  assert.deepEqual(projectN8PriorBib('src/utils/bibliographySupplement.js',Buffer.from(b),{strict:true}),oldBib);
 }
 for(const r of all){
  assert.deepEqual(curr[r.after_index-1],r.after);
  assert.throws(()=>projectN8PriorRows(curr.filter(x=>x.record_id!==r.id),'general_notes',{strict:true}));
  for(const k of Object.keys(r.after))assert.throws(()=>projectN8PriorRows(curr.map(x=>x.record_id===r.id?{...x,[k]:x[k]+'誤'}:x),'general_notes',{strict:true}));
 }
 assert.throws(()=>projectN8PriorRaw(Buffer.concat([raw,Buffer.from('\n')]),'general_notes',{strict:true}));
 assert.throws(()=>projectN8PriorBib('src/utils/bibliographySupplement.js',Buffer.concat([bib,Buffer.from(' ')]),{strict:true}));
 assert.throws(()=>projectN8PriorRows([curr[1],curr[0],...curr.slice(2)],'general_notes',{strict:true}));
});
test('N8 exact 4 new bibliographies + 2 locator patches; existing page links unchanged',()=>{
 const additions=f.steps.flatMap(s=>s.bibliography.additions),patches=f.steps.flatMap(s=>s.bibliography.patches);
 assert.equal(additions.length,4);assert.equal(patches.length,2);
 for(const {entry} of additions){assert.deepEqual(getBibliographyEntry(entry.key),entry);for(const [l,u] of Object.entries(entry.pageLinks))assert.equal(getSourceLink(entry.key+' '+l),u);}
 for(const p of patches){
  const actual=getBibliographyEntry(p.key);assert.deepEqual(actual,p.after);
  assert.deepEqual(projectN8PriorBibEntry(actual,{strict:true}),p.before);
  for(const [l,u] of Object.entries(p.before.pageLinks))assert.equal(actual.pageLinks[l],u);
  for(const [l,u] of Object.entries(p.after.pageLinks))assert.equal(getSourceLink(p.key+' '+l),u,p.key+' '+l);
  assert.throws(()=>projectN8PriorBibEntry({...actual,title:'誤'},{strict:true}));
 }
});
test('N8 distribution and ecology remain distinct, no dated voucher/larval association contaminates season',()=>{
 for(const {after:r} of all){
  const i={type:r.insect_id==='species-21357'?'aphid':r.insect_id==='species-20406'?'butterfly':'moth',generalNotes:[{...r,type:r.note_type}]};
  const d=buildInsectDetailNotes(i);assert.deepEqual(d.seasonRecords,[],r.record_id);assert.deepEqual(getInsectSeasonMonths(i),[],r.record_id);
  const citation=r.reference+' p. '+r.page;
  const list=r.note_type==='分布'?d.distributionNotes:d.ecologyNotes;
  assert.deepEqual(list,[{content:r.content,sources:[citation]}]);assert.deepEqual(r.note_type==='分布'?d.ecologyNotes:d.distributionNotes,[]);
  if(r.record_id!=='note-shirouzu-20406-20261226-ecology')assert.equal(getSourceLink(citation),getBibliographyEntry(r.reference).pageLinks['p. '+r.page],r.record_id);
  if(r.insect_id==='species-2901')assert.deepEqual(splitEcologyOccurrence(r.content),{occurrence:[],ecology:['2009年7月18日に大阪府箕面市のヤマガラの巣箱から回収した巣内堆積物から、同年8月20日に1個体が羽化した。','食性は不明で、枯れた蘚苔類を摂食した可能性が指摘されている。']});
 }
});

