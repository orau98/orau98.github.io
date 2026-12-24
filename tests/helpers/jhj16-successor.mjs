import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const bytes=fs.readFileSync(new URL('../../data/source_audits/jhj-direct-original-conditions16-2026-12-24.json',import.meta.url));
assert.equal(createHash('sha256').update(bytes).digest('hex'),'03bbfa1ffcc7da964baf889d5a621fbcc95e4ae9d03ac561b838f4cb747b81f0');
export const jhj16Fixture=JSON.parse(bytes);
const byId=new Map(jhj16Fixture.changes.map(c=>[c.id,c]));
assert.equal(byId.size,16);
export function projectJhj16Predecessor(row){
 const change=byId.get(row?.record_id);
 if(!change)return row;
 assert.deepEqual(row,change.after,change.id);
 return change.before;
}
