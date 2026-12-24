import { projectGleneaPredecessor } from './gleneaUnconfirmedHistory.mjs';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import assert from 'node:assert/strict';
const raw=readFileSync(new URL('../../data/source_audits/dec23-biology-overlap4-2026-12-23.json',import.meta.url));
assert.equal(createHash('sha256').update(raw).digest('hex'),'4bb61dc41f680a1ec4d8ca52117b41a256791b3e45da16a257e2f2b9e389a58c');
export const biology4=JSON.parse(raw).changes;
const ids=new Set(['hostplant-900253','hostplant-909885','hostplant-909886','hostplant-909970']);
assert.equal(biology4.length,4);
assert.deepEqual(new Set(biology4.map(x=>x.id)),ids);
const byId=new Map(biology4.map(x=>[x.id,x]));
export function projectExactBiologyPredecessor(row){
 if(!row) return row;
 row=projectGleneaPredecessor(row);
 const c=byId.get(row.record_id);
 if(!c) return row;
 const {__recordIndex,...plain}=row;
 if(!isDeepStrictEqual(plain,c.after)) return row;
 return __recordIndex===undefined?{...c.before}:{...c.before,__recordIndex};
}
