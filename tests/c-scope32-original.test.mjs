import {projectManoTeradaPriorNoteCsv,projectManoTeradaProtectedCsv} from './helpers/mano-terada2013-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';import {createHash} from 'node:crypto';
import {parseCsv,toObjects,applyEdits} from '../scripts/lib/csvQuality.mjs';
import {cScope32Fixture as f,projectCScope32PriorCsv,projectCScope32PriorMap} from './helpers/c-scope32-successor.mjs';
import {kamikiriNoteHistory,aphidNoteHistory,kanagawaNoteHistory,assertSource6NotePopulation} from '../scripts/lib/decemberNoteHistory.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z),sha=x=>createHash('sha256').update(x).digest('hex');
test('32 exact original source group/species scope qualifiers change content only; every other note/host/taxon protected',()=>{
 const raw=read('normalized_data/general_notes.csv');assert.equal(raw,read('public/general_notes.csv'));
 const prior=rows(projectCScope32PriorCsv(raw)),live=rows(projectManoTeradaPriorNoteCsv(raw)),exp=new Map(f.changes.map(z=>[z.id,z.after]));
 assert.equal(live.length,9426);assert.equal(exp.size,32);assert.equal(f.c613_anti_join,0);assert.deepEqual(live,prior.map(z=>exp.get(z.record_id)||z));
 assert.deepEqual(projectCScope32PriorMap(new Map(live.map(z=>[z.record_id,z]))),new Map(prior.map(z=>[z.record_id,z])));
 for(const [p,h] of Object.entries(f.protected_sha256))assert.equal(sha(projectManoTeradaProtectedCsv(p,read(p))),h,p);
 for(const z of f.changes){assert.deepEqual(Object.keys(z.before).filter(k=>z.before[k]!==z.after[k]),['content']);assert.throws(()=>projectCScope32PriorCsv(raw.replace(z.afterRaw,z.beforeRaw)));const parsed=parseCsv(raw),r=toObjects(parsed).find(x=>x.record_id===z.id);for(const [k,v] of Object.entries(z.after))assert.throws(()=>projectCScope32PriorCsv(applyEdits(raw,parsed.records,[{recordIndex:r.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:v+'tamper'}])));}
});
test('historical longhorn/aphid/leaf-beetle source populations accept exact scope32 successor only',()=>{
 const live=rows(read('normalized_data/general_notes.csv'));
 const af=JSON.parse(read('data/source_audits/japanese-aphid-guide-general-note-integrity-2026-07-12.json'));
 const aphidLegacy=af.approved_source_notes;
 // The original approved July notes are constructed by the same historical guide ledger.
 assert.equal(aphidLegacy.length,235);
 const aphid=arr=>arr.filter(r=>r.reference==='日本原色アブラムシ図鑑');
 const source6=arr=>arr.filter(r=>r.reference.split(/\s*;\s*/u).includes('日本産ハムシ科生態覚書 (6)'));
 const families=[['日本産カミキリムシ',27,arr=>kamikiriNoteHistory(arr)],['日本原色アブラムシ図鑑',4,arr=>aphidNoteHistory(aphid(arr),aphidLegacy)],['日本産ハムシ科生態覚書 (6)',1,arr=>kanagawaNoteHistory(arr)]];
 for(const [source,count,history] of families){
  const targets=f.changes.filter(z=>z.after.reference===source);assert.equal(targets.length,count);
  const stage=history(live);for(const c of targets){assert.deepEqual(stage.approved.get(c.id),c.after,c.id);for(const k of Object.keys(c.after)){const drift=live.map(r=>r.record_id===c.id?{...r,[k]:r[k]+'-tamper'}:r);assert.throws(()=>history(drift),c.id+' '+k);}}
 }
 assert.doesNotThrow(()=>assertSource6NotePopulation(source6(live)));
 const h=f.changes.find(z=>z.before.insect_id==='species-H084');
 for(const k of Object.keys(h.after)){const drift=live.map(r=>r.record_id===h.id?{...r,[k]:r[k]+'-tamper'}:r);assert.throws(()=>assertSource6NotePopulation(source6(drift)),h.id+' '+k);}
});
