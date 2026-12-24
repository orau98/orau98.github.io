import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const raw=fs.readFileSync(new URL('../../data/source_audits/dec23-page104-exact-2026-12-23.json',import.meta.url));
assert.equal(createHash('sha256').update(raw).digest('hex'),'0eef2f7c7bddbb381bf2c9dc9a6d38109250b84a50a880f7d131705519207ab4');
const exact=new Map(JSON.parse(raw).filter(x=>['sayabane-12-suzuki-minami-masuoka-2013-cleoporus','sayabane-17-suzuki-2015-basilepta'].includes(x.sourceKey)||['host-society-journals-20261124-030','host-society-journals-20261124-031','host-society-journals-20261124-034'].includes(x.after.record_id)).map(x=>[x.after.record_id,x]));
assert.equal(exact.size,67);
// Only the sealed, exact later page-reference successor may be projected for
// historical evidence tests; preserve all biological fields and reject rollback.
export function projectPage104Predecessor(row){
 const x=exact.get(row.record_id);
 if(!x)return row;
 const comparable={...row};
 delete comparable.__recordIndex;
 assert.deepEqual(comparable,x.after,row.record_id+' exact later reference successor');
 return {...row,reference:x.beforeReference};
}
