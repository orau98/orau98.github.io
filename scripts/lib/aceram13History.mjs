import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const raw=fs.readFileSync(new URL('../../data/source_audits/cerambycidae-original-name-fields13-2026-12-24.json',import.meta.url));
assert.equal(createHash('sha256').update(raw).digest('hex'),'6ab0a5029b696d84f342be8c6e268d2b8e1f106323cfd86336d8b4101e8b1c32');
const fixture=JSON.parse(raw);
const byId=new Map(fixture.changes.map(c=>[c.id,c]));
assert.equal(byId.size,13);
export function projectAceram13Predecessor(row){
 const change=byId.get(row?.insect_id);
 if(!change)return row;
 assert.deepEqual(row,change.after,change.id);
 return change.before;
}
