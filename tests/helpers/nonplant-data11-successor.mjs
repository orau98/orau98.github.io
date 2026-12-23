import {projectJhj22Predecessor} from './jhj22-successor.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const bytes=fs.readFileSync(new URL('../../data/source_audits/nonplant-data11-exact-2026-12-23.json',import.meta.url));
assert.equal(createHash('sha256').update(bytes).digest('hex'),'4bd2fbb33a439b81f8038ac1443bbfaa90161baa2a65bfeeedce9a2816e26106');
const fixture=JSON.parse(bytes);
const oldBytes=fs.readFileSync(new URL('../../data/source_audits/dec23-jhj-exact208-2026-12-23.json',import.meta.url));
assert.equal(createHash('sha256').update(oldBytes).digest('hex'),'2a556dfeacbaccfb78b8a2c26e479a79637c726740ec71bbd60fabeeefd6b7b5');
const old=JSON.parse(oldBytes);
const ids=new Set(['hostplant-913230','hostplant-906024','hostplant-913349','hostplant-905950','hostplant-906697']);
const byFix=new Map(fixture.rows.map(f=>[f.after.record_id,f]));
const oldRows=new Map([...old.direct.map(d=>[d.row.record_id,d.row]),...old.rekeys.map(d=>[d.after.record_id,d.after])]);
assert.equal(fixture.rows.length,11);
assert.equal(byFix.size,11);
assert.deepEqual(new Set(fixture.rows.filter(f=>oldRows.has(f.before.record_id)).map(f=>f.before.record_id)),ids);
for(const id of ids)assert.deepEqual(byFix.get(id).before,oldRows.get(id),id);
function assertSuccessors(rows){
 const m=new Map(rows.map(r=>[r.record_id,r]));
 assert.equal(m.size,rows.length);
 for(const {after} of fixture.rows)assert.deepEqual(after.record_id==='hostplant-905950'?projectJhj22Predecessor(m.get(after.record_id)):m.get(after.record_id),after,after.record_id);
}
export function projectToPriorJhj208(rows){
 assertSuccessors(rows);
 return rows.map(r=>ids.has(r.record_id)?byFix.get(r.record_id).before:r);
}
export function projectToPriorPrey11(rows){
 assertSuccessors(rows);
 return rows.map(r=>byFix.has(r.record_id)?byFix.get(r.record_id).before:r);
}
