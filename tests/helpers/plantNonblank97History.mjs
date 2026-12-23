import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects,applyEdits} from '../../scripts/lib/csvQuality.mjs';
const bytes=fs.readFileSync(new URL('../../data/source_audits/plant-profile-nonblank97-2026-12-24.json',import.meta.url));
assert.equal(createHash('sha256').update(bytes).digest('hex'),'8fcbed17b96746c03109f0cd5fd72a06cdedd952f89434b070e7ddf874d7bc42');
const fixture=JSON.parse(bytes);
export function projectNonblank97ToPriorCsv(raw) {
 const parsed=parseCsv(raw),by=new Map(toObjects(parsed).map(({__recordIndex,...row})=>[row.profile_id,{row,index:__recordIndex}]));
 const edits=[];
 assert.equal(by.size,4884);
 assert.equal(fixture.changes.length,97);
 for(const c of fixture.changes){
  const entry=by.get(c.id);
  assert.deepEqual(entry.row,c.after,c.id);
  for(const field of Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]))edits.push({recordIndex:entry.index,fieldIndex:parsed.header.indexOf(field),newValue:c.before[field]});
 }
 return applyEdits(raw,parsed.records,edits);
}
