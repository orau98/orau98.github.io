import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const raw=fs.readFileSync(new URL('../../data/source_audits/dec23-original-condition4-2026-12-23.json',import.meta.url));
assert.equal(createHash('sha256').update(raw).digest('hex'),'25c974850cf18a422f1c211026ad98786472d3030db63ebd80a57a1f4c837cae');
export const condition4Fixture=JSON.parse(raw);
const exact=new Map(condition4Fixture.changes.map(r=>[r.id,r]));
const old127=JSON.parse(fs.readFileSync(new URL('../../data/source_audits/dec23-exact-citation127-2026-12-23.json',import.meta.url)));
const old208=JSON.parse(fs.readFileSync(new URL('../../data/source_audits/dec23-jhj-exact208-2026-12-23.json',import.meta.url)));
const prior=new Map([
 ['citation127',new Map(old127.map(r=>[r.after.record_id,r.after]))],
 ['jhj208',new Map([...old208.direct.map(r=>[r.row.record_id,r.row]),...old208.rekeys.map(r=>[r.after.record_id,r.after])])]
]);
for(const [key,ids] of Object.entries(condition4Fixture.historical)){
 const old=prior.get(key);
 assert.deepEqual([...exact.keys()].filter(id=>old.has(id)).sort(),[...ids].sort());
 for(const id of ids)assert.deepEqual(exact.get(id).before,old.get(id),id);
}
export function projectCondition4(rows,scope){
 const map=new Map(rows.map(r=>[r.record_id,r]));
 assert.equal(map.size,rows.length);
 for(const c of exact.values())assert.deepEqual(map.get(c.id),c.after,c.id);
 const allowed=scope==='all'?[...exact.keys()]:condition4Fixture.historical[scope];assert.ok(allowed);
 const selected=new Set(allowed);
 return rows.map(r=>selected.has(r.record_id)?exact.get(r.record_id).before:r);
}
export function projectCondition4Row(row,expected,scope){
 const id=expected.record_id;
 const allowed=condition4Fixture.historical[scope];assert.ok(allowed);
 if(!allowed.includes(id))return row;
 const c=exact.get(id);assert.deepEqual(row,c.after,id);assert.deepEqual(expected,c.before,id);return c.before;
}
