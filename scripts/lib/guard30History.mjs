import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const bytes=fs.readFileSync(new URL('../../data/source_audits/chrysomelidae-stage-direct30-2026-12-24.json',import.meta.url));
assert.equal(createHash('sha256').update(bytes).digest('hex'),'d3f89b323f2ecc3b436bd55295139c2607abffe605a2af6303b8bd366c66f17f');
export const guard30Fixture=JSON.parse(bytes);
const byId=new Map(guard30Fixture.changes.map(c=>[c.id,c]));
assert.equal(byId.size,30);
export function projectGuard30Predecessor(row){
 const change=byId.get(row?.record_id);
 if(!change)return row;
 const {__recordIndex,...plain}=row;
 assert.deepEqual(plain,change.after,change.id);
 return __recordIndex===undefined?change.before:{...change.before,__recordIndex};
}
