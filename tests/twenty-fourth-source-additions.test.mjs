import {projectN12PriorBibEntry} from '../scripts/lib/n12History.mjs';
import { beforeAdultEcologyRaw, beforeEcologyBibliography } from './helpers/adult-ecology-history.mjs';
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import Papa from 'papaparse';
import {createHash} from 'node:crypto';
import {future45,projectFuture45PriorRows,projectFuture45PriorRaw,projectFuture45PriorBib,projectFuture45PriorEntry} from './helpers/twenty-fourth-source-additions-successor.mjs';
import {getBibliographyEntry} from '../src/utils/bibliography.js';
import {getSourceLink,getReferenceMetaList} from '../src/utils/sourceLinks.js';
import {getLegacyInsectRoute} from '../src/utils/insectScientificName.js';
import {buildInsectPath,findInsectByRouteName} from '../src/utils/insectSlug.js';
const sha=x=>createHash('sha256').update(x).digest('hex');
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url));
const rows=raw=>{const p=Papa.parse(raw.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const canon=r=>JSON.stringify(r,Object.keys(r).sort());
test('45 exact approved source records and reversible predecessor, no unrelated data change',()=>{
 assert.equal(future45.parent_commit,'c4de0f0bc8810db840d9d7273aaee3b610f4b283');
 assert.equal(future45.parent_tree_expected,'225f550fcbd292a22e62e976b477e393cd9d7299');
 const counts={insects:8,hostplants:22,general_notes:15};let delta=0,strict=0;
 for(const [table,f] of Object.entries(future45.tables)){
  assert.equal(f.rows.length,counts[table]);
  const live=read('normalized_data/'+table+'.csv');
  assert.deepEqual(live,read('public/'+table+'.csv'));
  const raw=beforeAdultEcologyRaw(live,table);
  assert.equal(sha(raw),f.after_sha256);
  const before=projectFuture45PriorRaw(raw,table,{strict:true});assert.equal(sha(before),f.before_sha256);
  const a=rows(raw),b=rows(before);assert.deepEqual(projectFuture45PriorRows(a,table),b);
  assert.equal(a.length,f.after_count);assert.equal(b.length,f.before_count);
  const id=f.id_key,idx=new Map(f.rows.map(r=>[r.id,r]));assert.equal(idx.size,f.rows.length);
  assert.deepEqual(a,[...b.map(r=>idx.get(r[id])?.after??r),...f.rows.filter(r=>r.before===null).map(r=>r.after)]);
  for(const r of f.rows){
   assert.equal(sha(canon(r.after)),r.after_sha);assert.deepEqual(a[r.after_index-1],r.after);
   if(r.before)assert.equal(sha(canon(r.before)),r.before_sha);else assert.ok(!b.some(x=>x[id]===r.id));
   strict+=Number(r.strict_after)-Number(r.strict_before);
   if(table==='insects') assert(r.before && Object.keys(r.after).filter(k=>r.after[k]!==r.before[k]).every(k=>['japanese_name','subfamily','subfamily_jp','tribe','tribe_jp'].includes(k)));
   else {
    assert.equal(r.before,null);assert.doesNotMatch(r.id,/^candidate-/);
    const references=r.after.reference.split(/[;；]/).map(s=>s.trim());
    assert.ok(references.every(x=>getSourceLink(x)),r.id);
    if(table==='general_notes'&&!/[;；]/.test(r.after.reference)&&!/(?:^|\s)pp?\.\s*[0-9０-９]/i.test(r.after.reference)){
     const ref=r.after.reference+' p. '+r.after.page;
     const entry=getBibliographyEntry(r.after.reference);assert.ok(entry?.pageLinks?.['p. '+r.after.page],ref);
     assert.equal(getSourceLink(ref),entry.pageLinks['p. '+r.after.page],ref);
    }
   }
  }
  delta+=f.after_count-f.before_count;
  assert.throws(()=>projectFuture45PriorRaw(Buffer.concat([raw,Buffer.from('\n')]),table,{strict:true}));
 }
 assert.equal(delta,37);assert.equal(strict,37);
});
test('16 new references and three exact page-link enrichments preserve bibliography and compound citations',()=>{
 const f=future45.bibliography,raw=beforeEcologyBibliography(read('src/utils/bibliographySupplement.js'));assert.equal(sha(raw),f.after_sha256);
 assert.equal(sha(projectFuture45PriorBib('src/utils/bibliographySupplement.js',raw,{strict:true})),f.before_sha256);
 assert.throws(()=>projectFuture45PriorBib('src/utils/bibliographySupplement.js',Buffer.concat([raw,Buffer.from('\n')]),{strict:true}));
 assert.equal(f.additions.length,16);assert.equal(f.updates.length,3);
 for(const e of f.additions){
  assert.deepEqual(projectN12PriorBibEntry(getBibliographyEntry(e.key),{strict:true}),e,e.key);
  for(const [loc,url] of Object.entries(e.pageLinks||{}))assert.equal(getSourceLink(e.key+' '+loc),url,e.key+' '+loc);
 }
 for(const u of f.updates)for(const [loc,url] of Object.entries(u.pageLinks))assert.equal(getSourceLink(u.key+' '+loc),url,u.key+' '+loc);
 for(const u of f.updates){
  const entry=getBibliographyEntry(u.key),prior=projectFuture45PriorEntry(entry);
  assert.deepEqual(prior,{...entry,pageLinks:Object.fromEntries(Object.entries(entry.pageLinks).filter(([k])=>!Object.hasOwn(u.added_pageLinks,k)))});
  for(const loc of Object.keys(u.added_pageLinks)){
   assert.throws(()=>projectFuture45PriorEntry({...entry,pageLinks:{...entry.pageLinks,[loc]:'https://invalid.example/'}}));
   assert.throws(()=>projectFuture45PriorEntry({...entry,pageLinks:Object.fromEntries(Object.entries(entry.pageLinks).filter(([k])=>k!==loc))}));
  }
  assert.equal(projectFuture45PriorEntry({...entry,unrelated:'preserved'}).unrelated,'preserved');
  assert.equal(projectFuture45PriorEntry({...entry,pageLinks:{...entry.pageLinks,'p. 999':'https://unexpected.example/'}}).pageLinks['p. 999'],'https://unexpected.example/');
 }

 for(const r of future45.tables.general_notes.rows.filter(r=>r.after.reference.includes(';'))){
  const refs=getReferenceMetaList(r.after.reference);assert.equal(refs.length,2,r.id);assert.ok(refs.every(x=>x.link),r.id);
 }
});
test('new Japanese name preserves the existing exact stable route and narrow high-rank fixes do not shift record owner',()=>{
 const I=rows(read('normalized_data/insects.csv')),r=I.find(x=>x.insect_id==='species-21227');
 assert.equal(r.japanese_name,'ツメクサアブラムシ');assert.equal(getLegacyInsectRoute('species-21227'),'Aphis coronillae');
 const insects=I.map(x=>({id:x.insect_id,name:x.japanese_name,scientificName:x.scientific_name,routeName:getLegacyInsectRoute(x.insect_id)}));
 const item=findInsectByRouteName(insects,'Aphis coronillae');
 assert.equal(item.id,'species-21227');
 assert.equal(buildInsectPath({...item,type:'aphid'},'ja'),'/aphid/Aphis%20coronillae/');
 assert.equal(buildInsectPath({...item,type:'aphid'},'en'),'/en/aphid/Aphis%20coronillae/');
 const p=I.find(x=>x.insect_id==='species-0310');assert.equal(p.subfamily,'');assert.equal(p.tribe,'');
});
