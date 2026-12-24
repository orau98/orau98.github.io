import {projectKiriga16PriorCsv} from './kiriga16-successor.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects,applyEdits} from '../../scripts/lib/csvQuality.mjs';
const bytes=fs.readFileSync(new URL('../../data/source_audits/opogona-misattribution6-original-2026-12-24.json',import.meta.url));
assert.equal(createHash('sha256').update(bytes).digest('hex'),'60830eea5415f2490f0b025414a3f4df65fe16fdeb3469712cad7cbae28c3c1e');
export const opogona6Fixture=JSON.parse(bytes);
const digest=s=>createHash('sha256').update(s).digest('hex');
export function projectOpogona6PriorCsv(raw){
 raw=projectKiriga16PriorCsv(raw);
 assert.equal(digest(raw),opogona6Fixture.after_host_csv_sha256);
 const parsed=parseCsv(raw),all=toObjects(parsed),byId=new Map(all.map(z=>[z.record_id,z])),edits=[];
 assert.equal(all.length,opogona6Fixture.final_count);assert.equal(byId.size,all.length);
 for(const z of opogona6Fixture.archived){
  assert(!byId.has(z.retired.record_id));
  const {__recordIndex,...retained}=byId.get(z.retained.record_id);assert(Number.isInteger(__recordIndex));assert.deepEqual(retained,z.retained);
  for(const k of Object.keys(retained))if(k!=='record_id')assert.equal(retained[k],z.corrected_equivalent[k]);
 }
 for(const z of opogona6Fixture.reassigned){
  const {__recordIndex,...row}=byId.get(z.after.record_id);assert.deepEqual(row,z.after);for(const k of z.changedFields)edits.push({recordIndex:__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:z.before[k]})
 }
 const priorEdited=applyEdits(raw,parsed.records,edits),p=parseCsv(priorEdited),chunks=p.records.map(q=>priorEdited.slice(q.start,q.end));
 for(const z of opogona6Fixture.archived.slice().sort((a,b)=>a.original_record_index-b.original_record_index))chunks.splice(z.original_record_index,0,z.original_text);
 const prior=p.bom+chunks.join('');assert.equal(digest(prior),opogona6Fixture.before_host_csv_sha256);return prior;
}
