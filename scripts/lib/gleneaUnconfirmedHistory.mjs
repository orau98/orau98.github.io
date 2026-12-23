import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import assert from 'node:assert/strict';
const raw=readFileSync(new URL('../../data/source_audits/glenea-adult-traces-unconfirmed16-2026-12-23.json',import.meta.url));
assert.equal(createHash('sha256').update(raw).digest('hex'),'7dc5acd5a0307c2ca8d8b0e77e37f97f490033a8b8217f296280bfda0094c73c');
export const glenea16=JSON.parse(raw).changes;
assert.deepEqual(glenea16.map(c=>c.id),["hostplant-909854", "hostplant-909855", "hostplant-909856", "hostplant-909857", "hostplant-909858", "hostplant-909860", "hostplant-909861", "hostplant-909862", "hostplant-909863", "hostplant-909864", "hostplant-909865", "hostplant-909866", "hostplant-909867", "hostplant-909878", "hostplant-909880", "hostplant-909881"]);
const byId=new Map(glenea16.map(c=>[c.id,c]));
export function projectGleneaPredecessor(row) {
  if (!row) return row;
  const c=byId.get(row.record_id);
  if (!c) return row;
  const {__recordIndex,...plain}=row;
  if(!isDeepStrictEqual(plain,c.after)) return row;
  return __recordIndex===undefined?{...c.before}:{...c.before,__recordIndex};
}
