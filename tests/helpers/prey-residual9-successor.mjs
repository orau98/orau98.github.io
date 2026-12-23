import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const bytes=fs.readFileSync(new URL('../../data/source_audits/prey-residual9-original-2026-12-23.json',import.meta.url));
assert.equal(createHash('sha256').update(bytes).digest('hex'),'7827f8cbbf3e28ded691c31926fc0e131548b3fbd6a6ebe6176ba80bf2c573b8');
export const preyResidual9=JSON.parse(bytes).changes;
const byId=new Map(preyResidual9.map(c=>[c.id,c]));
assert.equal(byId.size,9);
const old127=new Set(['hostplant-906724','hostplant-913414','hostplant-906711','hostplant-906735','hostplant-913242','hostplant-913401']);
const old208=new Set(['hostplant-906047']);
export function projectPreyResidual9(row,expected,history){
 const ids=history==='citation127'?old127:history==='jhj208'?old208:null;
 assert(ids,'explicit historical scope required');
 if(!ids.has(expected.record_id))return row;
 const c=byId.get(expected.record_id);
 assert.deepEqual(c.before,expected,c.id+' historical predecessor');
 assert.deepEqual(row,c.after,c.id+' exact current successor');
 return c.before;
}
