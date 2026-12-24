import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const raw=fs.readFileSync(new URL('../../data/source_audits/dec23-original-nominal2-2026-12-23.json',import.meta.url));
assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'bc3015e4396df773030227a5ff921bfc953974e73f005cec35c20f87b4ed382b');
export const nominal2Ledger=JSON.parse(raw);
export function projectNominal2Successor(actual,id,priorName){
 const row=nominal2Ledger.changes.find(r=>r.id===id);
 assert.ok(row,id);
 assert.equal(priorName,row.before.scientific_name,id+' exact legacy spelling');
 assert.deepEqual(actual,row.after,id+' complete successor row');
 return row.before.scientific_name;
}
