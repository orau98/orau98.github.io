import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const read=p=>fs.readFileSync(new URL('../../data/source_audits/'+p,import.meta.url));
const sha=b=>createHash('sha256').update(b).digest('hex');
const bytes=read('dec23-condition8-original-2026-12-23.json');
assert.equal(sha(bytes),'ffda522dc7eef11159767f4ff524acf6db2e2bd46a9ed60b556885628e402550');
export const condition8Fixture=JSON.parse(bytes);
const byId=new Map(condition8Fixture.changes.map(c=>[c.before.record_id,c]));
assert.equal(byId.size,8);
const guards=[
 ['citation113','dec23-direct-citation113-2026-12-23.json','e697ecda5efe9b8c40745e889108640fd07f0aec14e9c0a5da361478b8ae4ded',['hostplant-907287','hostplant-913423','hostplant-913424','hostplant-913425']],
 ['jhj208','dec23-jhj-exact208-2026-12-23.json','2a556dfeacbaccfb78b8a2c26e479a79637c726740ec71bbd60fabeeefd6b7b5',['hostplant-907326','hostplant-913310','hostplant-913311']]
];
const groups=new Map();
for(const [key,file,hash,ids] of guards){
 const raw=read(file);assert.equal(sha(raw),hash);
 const old=JSON.parse(raw);
 const set=new Set(ids);
 const oldRows=new Map([...old.direct.map(d=>[d.row.record_id,d.row]),...old.rekeys.map(d=>[d.after.record_id,d.after])]);
 assert.deepEqual([...byId.keys()].filter(id=>oldRows.has(id)).sort(),[...ids].sort());
 for(const id of set)assert.deepEqual(byId.get(id).before,oldRows.get(id),id);
 groups.set(key,set);
}
export function assertCondition8Current(rows){
 const m=new Map(rows.map(r=>[r.record_id,r]));
 assert.equal(m.size,rows.length);
 for(const {after} of condition8Fixture.changes)assert.deepEqual(m.get(after.record_id),after,after.record_id);
}
export function projectCondition8(rows,group){
 assertCondition8Current(rows);
 const set=group==='all'?new Set(byId.keys()):groups.get(group);
 assert.ok(set,group);
 return rows.map(r=>set.has(r.record_id)?byId.get(r.record_id).before:r);
}
