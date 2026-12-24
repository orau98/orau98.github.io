import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const bytes=fs.readFileSync(new URL('../../data/source_audits/jhj-direct-original-conditions22-2026-12-24.json',import.meta.url));
assert.equal(createHash('sha256').update(bytes).digest('hex'),'1a53824a07d4a3fe8fe3ebede25ec6f9a33a61bde376559a8b20b6e6e9682526');
export const jhj22Fixture=JSON.parse(bytes);
const byId=new Map(jhj22Fixture.changes.map(c=>[c.id,c]));
assert.equal(byId.size,22);
export function projectJhj22Predecessor(row){
 const change=byId.get(row?.record_id);
 if(!change)return row;
 assert.deepEqual(row,change.after,change.id);
 return change.before;
}
