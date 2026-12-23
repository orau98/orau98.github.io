import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';
const raw=fs.readFileSync(new URL('../../data/source_audits/eutetrapha-adult-part5-original-2026-12-23.json',import.meta.url));
assert.equal(createHash('sha256').update(raw).digest('hex'),'c45f5bda22c7732714712c09fe5e94c3c66b048092431d875bbba4440d8c2f40');
const ledger=JSON.parse(raw),changes=new Map(ledger.changes.map(c=>[c.id,c]));
assert.equal(changes.size,5);
const exact=(r,e)=>Boolean(r)&&Object.keys(r).length===Object.keys(e).length&&Object.entries(e).every(([k,v])=>r[k]===v);
// The old comprehensive source audit remains immutable. A fully current
// December snapshot must retain these exact p654 successors; project only
// complete rows to its former evidence for non-writing historical checks.
export function priorEutetraphaAdultPartRows(rows,isCurrent){
 if(!isCurrent)return rows;
 const seen=new Set();
 const projected=rows.map(r=>{
  const c=changes.get(r.record_id);if(!c)return r;
  assert.ok(!seen.has(c.id));seen.add(c.id);
  assert.equal(c.before.plant_part,'葉・若枝');assert.equal(c.after.plant_part,'葉柄・葉脈');
  assert.deepEqual(c.after,{...c.before,plant_part:c.after.plant_part,notes:c.after.notes});
  assert.ok(exact(r,c.after),'Eutetrapha p654 complete successor '+c.id);
  return {...c.before};
 });
 assert.equal(seen.size,changes.size,'Missing Eutetrapha p654 successor');
 return projected;
}
