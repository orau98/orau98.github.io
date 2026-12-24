import {projectCNegativeScope8PriorCsv} from './helpers/c-negative-scope8-successor.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {collectGeneralNoteIssues} from '../scripts/lib/generalNoteQuality.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const exact=(r,v)=>r&&Object.keys(r).filter(k=>k!=='__recordIndex').length===Object.keys(v).length&&Object.entries(v).every(([k,x])=>r[k]===x);
const read=(file)=>toObjects(parseCsv(fs.readFileSync(path.join(root,file),'utf8')));
function audit(name,hash,counts){
 const raw=fs.readFileSync(path.join(root,'data/source_audits',name));
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),hash);
 const j=JSON.parse(raw);assert.deepEqual(j.counts,counts);
 assert.equal(j.changes.length,Object.values(counts).reduce((a,b)=>a+b,0));
 assert.equal(new Set(j.changes.map(c=>c.id)).size,j.changes.length);return j;
}
function validate(rows,j,key){
 const m=new Map(rows.map(r=>[r[key],r]));assert.equal(m.size,rows.length);
 for(const c of j.changes){assert.ok(c.evidence);if(c.after)assert.ok(exact(m.get(c.id),c.after),c.id);else assert.ok(!m.has(c.id),c.id)}
}
const gnFile='normalized_data/general_notes.csv';
const gn=()=>audit('zukan3-notes-original-2026-12-23.json','14146bc823412546674002559171034563022248f5b8d0a2f3c772f5bac94f35',{modified:13,removed:4});
const plFile='normalized_data/plant_profiles.csv';
const pl=()=>audit('plant-profile-original-rock-distribution-2026-12-23.json','bbe1bb095a5680721f29f891ffd751b6b9d40ab01d08b6044907bcb56ccd1b3a',{modified:5});
test('original moth notes preserve the correct species and remove unsupported or duplicate evidence',()=>{
 const j=gn(),rows=toObjects(parseCsv(projectCNegativeScope8PriorCsv(fs.readFileSync(path.join(root,gnFile),'utf8'))));validate(rows,j,'record_id');
 assert.deepEqual(fs.readFileSync(path.join(root,gnFile)),fs.readFileSync(path.join(root,'public/general_notes.csv')));
 for(const c of j.changes.filter(c=>c.after)) {for(const key of ['record_id','insect_id','reference','year'])assert.equal(c.before[key],c.after[key]);assert.deepEqual(collectGeneralNoteIssues(c.after),[]);}
 const by=new Map(rows.map(x=>[x.record_id,x]));
 for(const id of ['note-200264','note-1005883','note-999983','note-1006110'])assert.ok(by.has(id),id);
});
test('every note correction and every removal independently rejects reversion',()=>{
 const j=gn(),rows=toObjects(parseCsv(projectCNegativeScope8PriorCsv(fs.readFileSync(path.join(root,gnFile),'utf8'))));
 for(const c of j.changes)assert.throws(()=>validate(c.after?rows.map(r=>r.record_id===c.id?c.before:r):[...rows,c.before],j,'record_id'),{name:'AssertionError'},c.id);
});
test('plant profile OCR and historical distribution caveats only change evidenced fields',()=>{
 const j=pl(),rows=read(plFile);validate(rows,j,'profile_id');
 for(const c of j.changes) for(const key of Object.keys(c.before))if(!['habitat','distribution'].includes(key))assert.equal(c.before[key],c.after[key]);
});
test('each plant correction independently rejects a restored OCR error or missing caveat',()=>{
 const j=pl(),rows=read(plFile);
 for(const c of j.changes)assert.throws(()=>validate(rows.map(r=>r.profile_id===c.id?c.before:r),j,'profile_id'),{name:'AssertionError'},c.id);
});
