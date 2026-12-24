import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const bytes=fs.readFileSync(new URL('../../data/source_audits/jhj-direct-original-conditions40-2026-12-24.json',import.meta.url));
assert.equal(createHash('sha256').update(bytes).digest('hex'),'508ca5ca11cbd15a1257c107505dc49ef42f814c2737dca068d43c7d9e3aa1b8');
export const jhj40Fixture=JSON.parse(bytes);
const byId=new Map(jhj40Fixture.changes.map(c=>[c.id,c]));
assert.equal(byId.size,40);
export function projectJhj40Predecessor(row){
 const change=byId.get(row?.record_id);
 if(!change)return row;
 const {__recordIndex,...actual}=row;
 assert.deepEqual(actual,change.after,change.id);
 return __recordIndex===undefined?change.before:{...change.before,__recordIndex};
}

export function projectJhj40PriorCsv(raw){
 if(!Buffer.isBuffer(raw))throw new TypeError('expected raw CSV buffer');
 const s=raw.toString('utf8');
 const lines=s.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 const seen=new Set();
 const prior=lines.map(line=>{const id=line.substring(0,line.indexOf(','));const c=byId.get(id);if(!c)return line;assert.ok(!seen.has(id));seen.add(id);assert.equal(line,c.raw_after,id);return c.raw_before;}).join('');
 assert.equal(seen.size,40);
 const bytes=Buffer.from(prior,'utf8');
 // Original isolated predecessor remains sealed in the source fixture; this release follows separately verified public updates.
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'edc914fb5e8e211fa5574e62a1a56366c336551acded6971fc538820800d689c');
 return bytes;
}
