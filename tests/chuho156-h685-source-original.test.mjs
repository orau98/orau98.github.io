import {projectBiologyHostRaw} from './helpers/biology21-successor.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {parseCsv,toObjects,applyEdits} from '../scripts/lib/csvQuality.mjs';
import {projectChuho156PriorCsv,chuho156Fixture as f} from './helpers/chuho156-h685-successor.mjs';
import {getHostPlantNoteCleanup} from '../src/utils/publicHostPlantNotes.js';
import {getSourceLink,getReferenceMeta} from '../src/utils/sourceLinks.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const rows=s=>toObjects(parseCsv(s)).map(({__recordIndex,...r})=>r);
test('original Chuho 156 pp6-7: fifteen precise old source/incorrect taxon links corrected, distinct HHB records and unresolved holds unchanged',()=>{
 const raw=read('normalized_data/hostplants.csv');assert.equal(raw,read('public/hostplants.csv'));
 const prior=projectChuho156PriorCsv(raw),old=rows(prior),all=rows(projectBiologyHostRaw(raw)),m=new Map(old.map(z=>[z.record_id,z])),n=new Map(all.map(z=>[z.record_id,z]));
 assert.equal(f.archived.length,0);assert.equal(f.changed.length,15);assert.equal(all.length,old.length);
 const C=new Map(f.changed.map(z=>[z.before.record_id,z.after]));assert.equal(C.size,15);
 for(const z of f.changed){assert.deepEqual(m.get(z.before.record_id),z.before);assert.deepEqual(n.get(z.after.record_id),z.after);assert.ok(z.changedFields.every(k=>['insect_id','plant_name','observation_type','reference','notes'].includes(k)));assert.equal(z.after.life_stage,'');assert.equal(z.after.plant_part,z.before.plant_part);assert.equal(getHostPlantNoteCleanup(z.after.notes).note,z.after.notes);assert.match(getSourceLink(z.after.reference),/drive.google.com\/file\/d\/1e828AdpP00JBpAh6PRgIJ-GARsns2sea\/view/);assert(getReferenceMeta(z.after.reference).displayLabel.includes('p. '+z.source_page));}
 assert.deepEqual(all,old.map(z=>C.get(z.record_id)||z));for(const z of f.retained)assert.deepEqual(n.get(z.record_id),z);
 assert.equal(n.get('hostplant-007265').plant_name,'オイシバ');assert.equal(n.get('hostplant-007263').observation_type,'文献（海外・明記）');assert.equal(n.get('hostplant-007263').insect_id,'species-H689');
 assert.throws(()=>projectChuho156PriorCsv(prior));const parsed=parseCsv(raw);
 for(const z of f.changed){const record=toObjects(parsed).find(r=>r.record_id===z.after.record_id);for(const[k,v]of Object.entries(z.after))assert.throws(()=>projectChuho156PriorCsv(applyEdits(raw,parsed.records,[{recordIndex:record.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:v+'tamper'}])));}
});
