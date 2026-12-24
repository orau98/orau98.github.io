import {projectKiriga16PriorCsv} from './helpers/kiriga16-successor.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {parseCsv,toObjects,applyEdits} from '../scripts/lib/csvQuality.mjs';
import {normalizeHostRecord} from '../src/utils/hostRecord.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {projectOpogona6PriorCsv,opogona6Fixture as f} from './helpers/opogona6-successor.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const rows=s=>toObjects(parseCsv(s)).map(({__recordIndex,...r})=>r);
test('six exact wrong-species source associations corrected: three exact duplicates archived and three reassigned',()=>{
 const raw=read('normalized_data/hostplants.csv');assert.equal(raw,read('public/hostplants.csv'));const prior=projectOpogona6PriorCsv(raw),old=rows(prior),all=rows(projectKiriga16PriorCsv(raw)),oldBy=new Map(old.map(z=>[z.record_id,z])),by=new Map(all.map(z=>[z.record_id,z]));
 assert.equal(f.archived.length,3);assert.equal(f.reassigned.length,3);assert.equal(all.length,old.length-3);
 const retired=new Set(f.archived.map(z=>z.retired.record_id)),reassign=new Map(f.reassigned.map(z=>[z.before.record_id,z]));
 for(const z of f.archived){assert.deepEqual(oldBy.get(z.retired.record_id),z.retired);assert(!by.has(z.retired.record_id));assert.deepEqual(by.get(z.retained.record_id),z.retained);assert.deepEqual({...z.retained,record_id:z.corrected_equivalent.record_id},z.corrected_equivalent);assert.equal(z.retained.reference,z.retired.reference);}
 for(const z of f.reassigned){assert.deepEqual(oldBy.get(z.before.record_id),z.before);assert.deepEqual(by.get(z.after.record_id),z.after);assert.deepEqual(z.changedFields,['insect_id','observation_type','plant_part']);assert.equal(z.after.plant_part,'');assert.equal(getPlantRecordRole(normalizeHostRecord(z.after)),'host')}
 assert.deepEqual(all,old.filter(z=>!retired.has(z.record_id)).map(z=>reassign.get(z.record_id)?.after||z));
 assert.equal(all.filter(z=>z.insect_id==='species-0299').length,0);assert.equal(all.filter(z=>z.insect_id==='species-0301').length,6);
 assert.throws(()=>projectOpogona6PriorCsv(prior));const parsed=parseCsv(raw),objs=toObjects(parsed);
 for(const z of [...f.archived.map(x=>x.retained),...f.reassigned.map(x=>x.after)]){const row=objs.find(q=>q.record_id===z.record_id);for(const k of Object.keys(z))assert.throws(()=>projectOpogona6PriorCsv(applyEdits(raw,parsed.records,[{recordIndex:row.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:row[k]+'tamper'}])));}
});
