import {projectOpogona6PriorCsv} from './opogona6-successor.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects,applyEdits} from '../../scripts/lib/csvQuality.mjs';
const bytes=fs.readFileSync(new URL('../../data/source_audits/butterfly27-single-host-original-2026-12-24.json',import.meta.url));
assert.equal(createHash('sha256').update(bytes).digest('hex'),'cc378e2a66b95baac326def9d364bc00dc61665166e18385d43a38f62f94232d');
export const butterfly27Fixture=JSON.parse(bytes);
export function projectButterfly27Predecessor(row){
 const z=butterfly27Fixture.rows.find(q=>q.before.record_id===row?.record_id);
 if(!z)return row;
 const {__recordIndex,...actual}=row;
 assert.deepEqual(actual,z.independent_status==='hold'?z.before:z.after);
 return __recordIndex===undefined?z.before:{...z.before,__recordIndex};
}
const digest=s=>createHash('sha256').update(s).digest('hex');
export function projectButterfly27PriorCsv(raw){
 raw=projectOpogona6PriorCsv(raw);
 assert.equal(digest(raw),butterfly27Fixture.after_host_csv_sha256);
 const parsed=parseCsv(raw),all=toObjects(parsed),byId=new Map(all.map(x=>[x.record_id,x])),edits=[];
 assert.equal(all.length,butterfly27Fixture.row_count);assert.equal(byId.size,all.length);
 for(const z of butterfly27Fixture.rows){
  const {__recordIndex,...row}=byId.get(z.before.record_id);
  if(z.independent_status==='hold')assert.deepEqual(row,z.before);
  else{
   assert.deepEqual(row,z.after);
   for(const field of z.changedFields)edits.push({recordIndex:__recordIndex,fieldIndex:parsed.header.indexOf(field),newValue:z.before[field]})
  }
 }
 const prior=applyEdits(raw,parsed.records,edits);assert.equal(edits.length,butterfly27Fixture.changed_field_count);assert.equal(digest(prior),butterfly27Fixture.before_host_csv_sha256);return prior;
}
