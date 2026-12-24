import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const raw=fs.readFileSync(new URL('../../data/source_audits/kamikiri-residual10-original-condition-2026-12-23.json',import.meta.url));
assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'94d0f22eca59afb83824be5e1b9ce14db6d600025c96312b85f79a7a1baf2b0b');
const ledger=JSON.parse(raw);
export const indexConditionSuccessorIds=new Set([
 'host-kamikiri-host-index-p179-l16354-species-22061',
 'host-kamikiri-host-index-p179-l16363-species-22061',
]);
const next=new Map(ledger.changes.filter(c=>indexConditionSuccessorIds.has(c.id)).map(c=>[c.id,c]));
assert.equal(next.size,2);
const exact=(r,e)=>Boolean(r)&&Object.keys(r).length===Object.keys(e).length&&Object.entries(e).every(([k,v])=>r[k]===v);
export function projectKamikiriIndexConditionSuccessor(actual,recordId){
 if(!indexConditionSuccessorIds.has(recordId))return actual;
 const c=next.get(recordId);assert.equal(c.before.record_id,recordId);
 assert.equal(c.before.plant_part,'');assert.equal(c.after.plant_part,'樹皮下');
 assert.deepEqual(c.after,{...c.before,plant_part:c.after.plant_part,notes:c.after.notes});
 assert.ok(exact(actual,c.after),'original p483 full-row successor '+recordId);
 return c.before;
}
