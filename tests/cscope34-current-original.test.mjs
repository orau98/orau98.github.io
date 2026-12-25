import {projectButterfly7HistoricRead} from './helpers/butterfly7-production-successor.mjs';
import {projectSource7PriorRaw} from "./helpers/source7-production-successor.mjs";
import fs from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects,applyEdits} from '../scripts/lib/csvQuality.mjs';
import {cscope34 as f,projectCScope34PriorRaw,projectCScope34PriorMap} from './helpers/cscope34-current-successor.mjs';
import {kamikiriNoteHistory,aphidNoteHistory,kanagawaNoteHistory,assertSource6NotePopulation} from '../scripts/lib/decemberNoteHistory.mjs';
const read=p=>projectButterfly7HistoricRead(p,fs.readFileSync(new URL('../'+p,import.meta.url),'utf8')),rows=x=>toObjects(parseCsv(x.toString('utf8'))).map(({__recordIndex,...z})=>z);
test('34 original-confirmed exact source qualifiers only; 9387 other notes and both CSV mirrors unchanged',()=>{
 assert.equal(read('normalized_data/general_notes.csv'),read('public/general_notes.csv'));const raw=projectSource7PriorRaw(read('normalized_data/general_notes.csv'),'general_notes.csv');
 const protectedHashes={'normalized_data/insects.csv':'da8d9032c407d44174142b745e00af53c3def7915d44eb6d391084cd6d233e44','public/insects.csv':'da8d9032c407d44174142b745e00af53c3def7915d44eb6d391084cd6d233e44','normalized_data/hostplants.csv':'c94b37149dae2cfdfa25ef17b56fe5511f8ac4a1e752dadf2e348fbc24be64f0','public/hostplants.csv':'c94b37149dae2cfdfa25ef17b56fe5511f8ac4a1e752dadf2e348fbc24be64f0','normalized_data/plant_profiles.csv':'c99dbfe62264d06f52b74a07ed0aa71a43d4e41d486710448382b91b6b3f5734','public/instagram_posts.json':'5403b09c48fbd712dec201b75a6adaa71dd8f1c241507c8ac10c7d0dd73bc2df'};
 for(const [path,hash] of Object.entries(protectedHashes))assert.equal(createHash('sha256').update(path.endsWith('/hostplants.csv')?projectSource7PriorRaw(read(path),'hostplants.csv'):read(path)).digest('hex'),hash,path);
 const before=rows(projectCScope34PriorRaw(raw)),after=rows(raw),changes=new Map(f.changes.map(x=>[x.id,x]));
 assert.equal(before.length,9421);assert.equal(after.length,9421);assert.equal(changes.size,34);assert.deepEqual(after,before.map(x=>changes.get(x.record_id)?.after||x));
 assert.deepEqual(projectCScope34PriorMap(new Map(after.map(x=>[x.record_id,x]))),new Map(before.map(x=>[x.record_id,x])));
 const parsed=parseCsv(raw),all=toObjects(parsed);
 for(const c of f.changes){assert.deepEqual(Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]),c.id==='note-000006'?['content','page']:['content']);assert.throws(()=>projectCScope34PriorRaw(raw.replace(c.afterRaw,c.beforeRaw)));const x=all.find(z=>z.record_id===c.id);for(const [k,v] of Object.entries(c.after))assert.throws(()=>projectCScope34PriorRaw(applyEdits(raw,parsed.records,[{recordIndex:x.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:v+'tamper'}])));}
});
test('historic source groups preserve exact approved later scopes, reject partial and tampered changes',()=>{
 const v=rows(read('normalized_data/general_notes.csv')),legacy=JSON.parse(read('data/source_audits/japanese-aphid-guide-general-note-integrity-2026-07-12.json')).approved_source_notes;
 const aphid=a=>a.filter(x=>x.reference==='日本原色アブラムシ図鑑'),source6=a=>a.filter(x=>x.reference.split(/\s*;\s*/u).includes('日本産ハムシ科生態覚書 (6)'));
 const families=[['日本産カミキリムシ',27,kamikiriNoteHistory],['日本原色アブラムシ図鑑',4,x=>aphidNoteHistory(aphid(x),legacy)],['日本産ハムシ科生態覚書 (6)',2,kanagawaNoteHistory]];
 for(const [ref,count,history] of families){
  const targets=f.changes.filter(c=>c.after.reference===ref);assert.equal(targets.length,count);const stage=history(v);
  for(const c of targets){assert.deepEqual(stage.approved.get(c.id),c.after,c.id);for(const k of Object.keys(c.after)){const drift=v.map(r=>r.record_id===c.id?{...r,[k]:r[k]+'-tamper'}:r);assert.throws(()=>history(drift),c.id+' '+k);}}
 }
 assert.doesNotThrow(()=>assertSource6NotePopulation(source6(v)));
});
