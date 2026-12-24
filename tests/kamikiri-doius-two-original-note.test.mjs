import test from 'node:test';import fs from 'node:fs';import crypto from 'node:crypto';import assert from 'node:assert/strict';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getHostPlantNoteCleanup,getPublicHostPlantEvidenceNotes} from '../src/utils/publicHostPlantNotes.js';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');const raw=read('../data/source_audits/kamikiri-doius-two-original-note-2026-12-23.json'),f=JSON.parse(raw);
const rows=p=>toObjects(parseCsv(read(p))).map(({__recordIndex,...r})=>r);
const exact=(r,e)=>Boolean(r)&&Object.keys(r).length===Object.keys(e).length&&Object.entries(e).every(([k,v])=>r[k]===v);
test('two direct named-subspecific host references replace unsupported nominal-subspecies attribution; existing plant and role unchanged',()=>{
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'346b43fe78ed00245a9e3c1a63039b54db48e9a9e337bda4ddd144b52d7b7cc8');
 assert.equal(read('../normalized_data/hostplants.csv'),read('../public/hostplants.csv'));const by=new Map(rows('../normalized_data/hostplants.csv').map(r=>[r.record_id,r]));
 assert.deepEqual(f.changes.map(c=>c.id),['hostplant-912052','hostplant-912062']);
 for(const c of f.changes){
  assert.ok(exact(by.get(c.id),c.after),c.id);assert.deepEqual(c.after,{...c.before,notes:c.after.notes});
  assert.equal(getHostPlantNoteCleanup(c.source_note_proposal).note,c.after.notes);assert.deepEqual(getHostPlantNoteCleanup(c.after.notes).removedSegments,[]);
  assert.deepEqual(getPublicHostPlantEvidenceNotes([{notes:c.after.notes,name:c.after.plant_name,recordId:c.id}]),c.after.notes.split(' / '));
  assert.equal(c.before.notes,'基亜種(ドイカミキリ)のデータに基づく');assert.match(c.after.notes,/発育段階・部位・観察条件は未記載/);
  assert.ok(!exact(c.before,c.after));for(const[k,v]of Object.entries(c.after))assert.ok(!exact({...c.after,[k]:v+'tamper'},c.after),c.id+' '+k);
 }
});
