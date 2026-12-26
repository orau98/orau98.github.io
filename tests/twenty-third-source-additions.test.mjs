import {projectFuture45PriorRaw,projectFuture45PriorBib} from './helpers/twenty-fourth-source-additions-successor.mjs';
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import Papa from 'papaparse';
import {createHash} from 'node:crypto';
import {later40,projectLater40PriorRows,projectLater40PriorRaw,projectLater40PriorBib} from './helpers/twenty-third-source-additions-successor.mjs';
import {getBibliographyEntry} from '../src/utils/bibliography.js';
import {getSourceLink,getReferenceMetaList} from '../src/utils/sourceLinks.js';
const sha=x=>createHash('sha256').update(x).digest('hex');
const read=p=>{const raw=fs.readFileSync(new URL('../'+p,import.meta.url));const m=p.match(/(?:normalized_data|public)\/(insects|hostplants|general_notes)\.csv$/);return m?projectFuture45PriorRaw(raw,m[1],{strict:true}):projectFuture45PriorBib(p,raw);};
const rows=raw=>{const p=Papa.parse(raw.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const canon=r=>JSON.stringify(r,Object.keys(r).sort());
test('41 approved later source and integrity actions preserve exact predecessor, full row data and public mirrors',()=>{
  assert.equal(later40.parent_commit,'d9df03faadbecb0d304baeb9d766c68229b6fcb4');
  const counts={insects:8,hostplants:27,general_notes:6};let delta=0,strict=0;
  for(const [table,f] of Object.entries(later40.tables)){
    assert.equal(f.rows.length,counts[table]);
    const raw=read('normalized_data/'+table+'.csv');assert.deepEqual(raw,read('public/'+table+'.csv'));assert.equal(sha(raw),f.after_sha256);
    const prior=projectLater40PriorRaw(raw,table,{strict:true});assert.equal(sha(prior),f.before_sha256);
    const a=rows(raw),b=rows(prior);assert.deepEqual(projectLater40PriorRows(a,table),b);
    assert.equal(a.length,f.after_count);assert.equal(b.length,f.before_count);
    const id=f.id_key,idx=new Map(f.rows.map(r=>[r.id,r]));assert.equal(idx.size,f.rows.length);
    assert.deepEqual(a,[...b.map(r=>idx.get(r[id])?.after??r),...f.rows.filter(r=>r.before===null).map(r=>r.after)]);
    for(const r of f.rows){
      assert.equal(sha(canon(r.after)),r.after_sha);assert.deepEqual(a[r.after_index-1],r.after);
      if(r.before)assert.equal(sha(canon(r.before)),r.before_sha);else assert.ok(!b.some(x=>x[id]===r.id));
      strict+=Number(r.strict_after)-Number(r.strict_before);
      if(table!=='insects'){
        assert.doesNotMatch(r.id,/^candidate-/);
        const refs=r.after.reference.split(/[;；]/).map(s=>s.trim());
        assert.ok(refs.every(x=>getSourceLink(x)),`${r.id}: ${refs.filter(x=>!getSourceLink(x)).join(', ')}`);
      }
    }
    delta+=f.after_count-f.before_count;
    assert.throws(()=>projectLater40PriorRaw(Buffer.concat([raw,Buffer.from('\n')]),table,{strict:true}));
  }
  assert.equal(delta,29);assert.equal(strict,31);
  assert.equal(later40.tables.hostplants.rows.filter(r=>r.id.startsWith('hostplant-B1B6-035')).length,3);
  for(const r of later40.tables.hostplants.rows.filter(r=>r.id.startsWith('hostplant-B1B6-035'))){
    const refs=getReferenceMetaList(r.after.reference);assert.equal(refs.length,2);assert.ok(refs.every(x=>x.link));
  }
  const H=rows(read('normalized_data/hostplants.csv'));
  assert.equal(H.filter(r=>r.insect_id==='species-21539').length,2,'already published Longistigma records must not duplicate');
});
test('23 exact bibliography entries and two existing locator updates resolve and reverse exactly',()=>{
  const f=later40.bibliography,bytes=read('src/utils/bibliographySupplement.js');assert.equal(sha(bytes),f.after_sha256);
  assert.equal(sha(projectLater40PriorBib('src/utils/bibliographySupplement.js',bytes,{strict:true})),f.before_sha256);
  assert.throws(()=>projectLater40PriorBib('src/utils/bibliographySupplement.js',Buffer.concat([bytes,Buffer.from('\n')]),{strict:true}));
  assert.equal(f.additions.length,23);assert.equal(f.updates.length,2);
  for(const e of f.additions){
    assert.deepEqual(getBibliographyEntry(e.key),e,e.key);
    for(const [loc,url] of Object.entries(e.pageLinks||{}))assert.equal(getSourceLink(e.key+' '+loc),url,e.key+' '+loc);
  }
  for(const u of f.updates)for(const [loc,url] of Object.entries(u.pageLinks))assert.equal(getSourceLink(u.key+' '+loc),url,u.key+' '+loc);
  assert.equal(getSourceLink('hro-harienju-aphid 写真1–2・生態'),getSourceLink('hro-harienju-aphid'));
});
