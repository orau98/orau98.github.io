import { projectJournalPriorFile } from '../scripts/lib/journalSourceHistory.mjs';
// tests/i4-source-author.test.mjs (template after actual re-pin archive installed)
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import Papa from 'papaparse';
import {readI4Audit,projectI4PriorRaw,projectI4PriorRows,projectI4PriorTechnical} from '../scripts/lib/i4History.mjs';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {assignInsectRouteNames,toDetailRecord,toCatalogRecord} from '../scripts/lib/dataLiteRecords.mjs';
import {buildInsectPath} from '../src/utils/insectSlug.js';
import {getPreviousInsectRouteNames,getPreviousInsectMetaSlug} from '../src/utils/insectScientificName.js';
import {buildExplorerSuggestions} from '../src/utils/explorerSuggestions.js';
import {getExactHistoricalInsectSearchOwner,getHistoricalInsectSearchTerms} from '../src/utils/historicalInsectSearchTerms.js';
import {filterBySearchQuery,parseSearchQuery} from '../src/utils/searchQuery.js';
import {slugifyScientificLabel} from '../src/utils/englishNaming.js';
import {createUniqueSlug} from '../scripts/lib/meta/en/siteFiles.mjs';
const f=readI4Audit(),read=p=>projectJournalPriorFile(p,fs.readFileSync(new URL('../'+p,import.meta.url)));
const sha=x=>createHash('sha256').update(x).digest('hex');
const parse=b=>{const p=Papa.parse(b.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const raw=read('normalized_data/insects.csv'),rows=parse(raw),priorRaw=projectI4PriorRaw(raw,'insects',{strict:true}),priorRows=parse(priorRaw);
const by=rs=>new Map(rs.map(r=>[r.insect_id,r]));
const curr=by(rows),old=by(priorRows);
const names=new Set(f.insects.rows.map(r=>r.id));
const h=read('normalized_data/hostplants.csv'),n=read('normalized_data/general_notes.csv');
const pn='scripts/lib/previousInsectMetaSlugs.json',sn='src/utils/historicalInsectSearchTerms.js';
test('I4 byte-exact 4 rows, 6 scalars, mirrors, no H/N/P or other protected changes',()=>{
 assert.equal(sha(raw),f.insects.after_sha256);
 assert.deepEqual(raw,read('public/insects.csv'));
 assert.equal(sha(priorRaw),f.insects.before_sha256);
 assert.deepEqual(projectI4PriorRows(rows,'insects',{strict:true}),priorRows);
 assert.deepEqual(projectI4PriorRaw(priorRaw,'insects',{strict:true}),priorRaw);
 assert.deepEqual(projectI4PriorRows(priorRows,'insects',{strict:true}),priorRows);
 assert.equal(rows.length,priorRows.length);
 assert.equal(curr.size,rows.length);
 const diff=rows.filter((r,i)=>JSON.stringify(r)!==JSON.stringify(priorRows[i]));
 assert.deepEqual(new Set(diff.map(r=>r.insect_id)),names);
 assert.equal(diff.length,4);
 let scalars=0;
 for(const r of f.insects.rows){
   assert.deepEqual(curr.get(r.id),r.after);assert.deepEqual(old.get(r.id),r.before);
   scalars+=Object.keys(r.after).filter(k=>r.before[k]!==r.after[k]).length;
   assert.throws(()=>projectI4PriorRaw(raw.toString().replace(r.corrected_text,r.original_text),'insects',{strict:true}));
   for(const k of Object.keys(r.after).filter(k=>k!=='insect_id')){
     assert.throws(()=>projectI4PriorRows(rows.map(x=>x.insect_id===r.id?{...x,[k]:x[k]+'誤'}:x),'insects',{strict:true}),r.id+':'+k);
   }
 }
 assert.equal(scalars,6);
 assert.throws(()=>projectI4PriorRaw(Buffer.concat([raw,Buffer.from('\n')]),'insects',{strict:true}));
 assert.throws(()=>projectI4PriorRows([...rows,rows[0]],'insects',{strict:true}));
 assert.throws(()=>projectI4PriorRows([...rows].reverse(),'insects',{strict:true}));
 for(const [p,d] of Object.entries(f.protected_sha256))assert.equal(sha(read(p)),d,p);
 for(const [id,[hc,nc]] of Object.entries(f.expectedHN)){
   assert.equal(parse(h).filter(x=>x.insect_id===id).length,hc);
   assert.equal(parse(n).filter(x=>x.insect_id===id).length,nc);
 }
 assert.deepEqual(projectI4PriorRaw(h,'hostplants',{strict:true}),h);
 assert.deepEqual(projectI4PriorRaw(n,'general_notes',{strict:true}),n);
});
test('exact technical map insertion, no extra key, alias or mutation; byte inverse',()=>{
 for(const p of [pn,sn]){
   const b=read(p),s=f.files[p],before=projectI4PriorTechnical(p,b,{strict:true});
   assert.equal(sha(b),s.after_sha256);assert.equal(sha(before),s.before_sha256);
   assert.deepEqual(projectI4PriorTechnical(p,before,{strict:true}),before);
   assert.throws(()=>projectI4PriorTechnical(p,Buffer.concat([b,Buffer.from('\n')]),{strict:true}));
   assert.throws(()=>projectI4PriorTechnical(p,b.toString().replace(s.inserted_text,s.inserted_text+' '),{strict:true}));
 }
 const pins=JSON.parse(read(pn)),oldPins=JSON.parse(projectI4PriorTechnical(pn,read(pn),{strict:true}));
 assert.deepEqual(pins,{...oldPins,...f.metaPins});
 for(const [id,e] of Object.entries(f.searchTerms)){
   assert.deepEqual(getHistoricalInsectSearchTerms(id),e);
   for(const t of e.scientific)assert.equal(getExactHistoricalInsectSearchOwner(t),id);
 }
 assert.equal(getExactHistoricalInsectSearchOwner('unapproved historical search label'),'');
});
function runtime(rs){
 const c=convertNormalizedDataToStandardFormat(rs,parse(h),parse(n));assignInsectRouteNames(c);return Object.values(c).flat();
}
const normalizeRoute=x=>decodeURIComponent(x);
test('I4 owner routes stay canonical, historical search stays technical, Hydronaphis projections do not change',()=>{
 const prev=runtime(priorRows),next=runtime(rows);
 const b=new Map(prev.map(x=>[x.id,x])),a=new Map(next.map(x=>[x.id,x]));
 for(const id of names){
   const p=b.get(id),q=a.get(id);assert.ok(p&&q,id);
   for(const locale of ['ja','en'])assert.equal(buildInsectPath(p,locale),buildInsectPath(q,locale),id);
   assert.equal(p.synonyms,q.synonyms);assert.deepEqual(p.hostPlantsDetailed,q.hostPlantsDetailed);assert.deepEqual(p.generalNotes,q.generalNotes);
 }
 for(const id of ['species-21400','species-21403']){
   assert.deepEqual(toDetailRecord(b.get(id)),toDetailRecord(a.get(id)),id);
   assert.deepEqual(toCatalogRecord(b.get(id)),toCatalogRecord(a.get(id)),id);
   assert.equal(b.get(id).scientificFilename,a.get(id).scientificFilename);
 }
 for(const [id,e] of Object.entries(f.searchTerms)){
   const owner=a.get(id);
   // Search-only old names must not enter raw synonym or previous-route map.
   for(const t of e.scientific){
     assert.ok(!String(owner.synonyms||'').includes(t));
     assert.ok(!getPreviousInsectRouteNames(id).includes(t));
     const query=parseSearchQuery(t);
     const selected=next.filter(i=>i.id===getExactHistoricalInsectSearchOwner(query.text));
     const result=filterBySearchQuery(selected,query,i=>[i.name,i.scientificName,...Object.values(getHistoricalInsectSearchTerms(i.id)).flat()].map(x=>x.toLowerCase()));
     assert.deepEqual(result.map(i=>i.id),[id]);
     for(const locale of ['ja','en']){
       const s=buildExplorerSuggestions({searchTerm:t,activeTab:'insects',locale,allInsects:next,insectImageIndex:{imageNames:new Set(),imageExtensions:new Map(),normalizedEntries:new Map()}});
       assert.deepEqual(s.filter(x=>x.detailPath).map(x=>x.detailPath),[buildInsectPath(owner,locale)],t);
     }
   }
 }
 // Plans only: all clean generated owner routes and default EN metadata slugs.
 // Real postbuild/HTTP/sitemap gate separately required; no fake 200/404.
 const plan=new Set(next.flatMap(i=>['ja','en'].map(l=>normalizeRoute(buildInsectPath(i,l)))));
 const pins=JSON.parse(read(pn));const used=new Map();
 for(const i of next){
   if(!used.has(i.type))used.set(i.type,new Set());
   const u=used.get(i.type),s=createUniqueSlug(pins[i.id]||slugifyScientificLabel(i.scientificName)||i.id,u,i.type+'-'+(u.size+1));
   plan.add('/en/meta/'+i.type+'/'+s+'.html');plan.add('/meta/'+i.type+'/'+i.id+'.html');
   if(f.metaPins[i.id])assert.equal(s,f.metaPins[i.id],'pinned slug collision');
 }
 for(const p of f.routeGuard.required200)assert.ok(plan.has(normalizeRoute(p)),p);
 for(const p of f.routeGuard.required404)assert.ok(!plan.has(normalizeRoute(p)),p);
 for(const id of Object.keys(f.metaPins))assert.ok(!getPreviousInsectMetaSlug(id)||getPreviousInsectMetaSlug(id)===f.metaPins[id]);
});
