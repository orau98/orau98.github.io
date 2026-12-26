import {projectLater40PriorRaw,projectLater40PriorBib} from './helpers/twenty-third-source-additions-successor.mjs';
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import Papa from 'papaparse';
import {createHash} from 'node:crypto';
import {sourceAdditions,projectSourceAdditionsPriorRows,projectSourceAdditionsPriorRaw,projectSourceAdditionsPriorBib} from './helpers/twenty-second-source-additions-successor.mjs';
import {getBibliographyEntry} from '../src/utils/bibliography.js';
import {getSourceLink,getReferenceMeta} from '../src/utils/sourceLinks.js';
const sha=x=>createHash('sha256').update(x).digest('hex');
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url));
const rows=raw=>{const p=Papa.parse(raw.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const canon=r=>JSON.stringify(r,Object.keys(r).sort());
test('32 approved source actions: exact complete row delta, mirror, narrow plant holds and immutable unrelated fields',()=>{
 assert.equal(sourceAdditions.parent_commit,'908ff81939ee717e473fcc7d9d08922bcd50525a');
 assert.equal(sourceAdditions.tables.hostplants.rows.length,22);
 assert.equal(sourceAdditions.tables.general_notes.rows.length,8);
 assert.equal(sourceAdditions.tables.insects.rows.length,2);
 for(const [table,f] of Object.entries(sourceAdditions.tables)){
  const raw=projectLater40PriorRaw(read('normalized_data/'+table+'.csv'),table,{strict:true});assert.deepEqual(raw,projectLater40PriorRaw(read('public/'+table+'.csv'),table,{strict:true}));assert.equal(sha(raw),f.after_sha256);
  const prior=projectSourceAdditionsPriorRaw(raw,table,{strict:true});assert.equal(sha(prior),f.before_sha256);
  const a=rows(raw),b=rows(prior);assert.deepEqual(projectSourceAdditionsPriorRows(a,table),b);
  assert.equal(a.length,f.after_count);assert.equal(b.length,f.before_count);
  const id=f.id_key,idx=new Map(f.rows.map(r=>[r.id,r]));assert.equal(idx.size,f.rows.length);
  assert.deepEqual(a,[...b.map(r=>idx.get(r[id])?.after??r),...f.rows.filter(r=>r.before===null).map(r=>r.after)]);
  for(const r of f.rows){
   assert.equal(sha(canon(r.after)),r.after_sha);assert.deepEqual(a[r.after_index-1],r.after);
   if(r.before)assert.equal(sha(canon(r.before)),r.before_sha);else assert.ok(!b.some(x=>x[id]===r.id));
   if(table!=='insects'){
    assert.doesNotMatch(r.id,/^candidate-/);assert.ok(getSourceLink(r.after.reference),r.id);
    assert.match(getReferenceMeta(r.after.reference).key,/^[a-z]/,r.id);
   }
  }
  assert.throws(()=>projectSourceAdditionsPriorRaw(Buffer.concat([raw,Buffer.from('\n')]),table,{strict:true}));
 }
 const h=sourceAdditions.tables.hostplants.rows.map(r=>r.id);
 for(const held of sourceAdditions.held_source_only)assert.ok(!h.includes(held.id));
 const i=sourceAdditions.tables.insects.rows;
 for(const r of i){
  const changed=Object.keys(r.before).filter(k=>r.before[k]!==r.after[k]).sort();
  assert.deepEqual(changed,r.id==='species-H303'?['tribe','tribe_jp']:['notes']);
 }
});
test('eleven exact bibliography entries and existing Owada page links are present and reversible',()=>{
 const f=sourceAdditions.bibliography; const bytes=projectLater40PriorBib('src/utils/bibliographySupplement.js',read('src/utils/bibliographySupplement.js'),{strict:true});assert.equal(sha(bytes),f.after_sha256);
 const current=bytes.toString('utf8');assert.ok(current.endsWith(f.append_text+'];\n'));
 const prev=current.slice(0,-(f.append_text+'];\n').length)+'];\n';
 assert.equal(prev.split(f.new_text).length,2);
 assert.equal(sha(prev.replace(f.new_text,f.old_text)),f.before_sha256);
 assert.equal(sha(projectSourceAdditionsPriorBib('src/utils/bibliographySupplement.js',bytes,{strict:true})),f.before_sha256);
 assert.throws(()=>projectSourceAdditionsPriorBib('src/utils/bibliographySupplement.js',Buffer.concat([bytes,Buffer.from('\n')]),{strict:true}));
 assert.equal(f.additions.length,11);
 for(const entry of f.additions)assert.deepEqual(getBibliographyEntry(entry.key),entry);
 assert.ok(getSourceLink('owada-et-al-2006-imperial-palace-moths p. 41').endsWith('#page=5'));
 assert.ok(getSourceLink('owada-et-al-2006-imperial-palace-moths p. 42').endsWith('#page=6'));
});
