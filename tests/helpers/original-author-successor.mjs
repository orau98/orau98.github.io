import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const raw=fs.readFileSync(new URL('../../data/source_audits/original-author37-agrilus1-2026-12-23.json',import.meta.url));
assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'d539f56f2167158937ab51a301809545cc3313910617e0969947f347fc80462d');
export const authorLedger=JSON.parse(raw);
export const authorExact=new Map(authorLedger.changes.map(c=>[c.id,c]));
export const exactAuthorRow=(row,expected)=>Boolean(row)&&Object.keys(row).filter(k=>k!=='__recordIndex').length===Object.keys(expected).length&&Object.entries(expected).every(([k,v])=>row[k]===v);
export function projectOriginalAuthorSuccessor(actual,previous,scope) {
 const allowed=scope==='aphid237'?authorLedger.aphid237_successors:scope==='bup34'?authorLedger.bup34_successors:[];
 const id=previous.insect_id;
 if(!allowed.includes(id))return actual;
 const s=authorExact.get(id);
 assert.ok(exactAuthorRow(actual,s.after),'new sealed full-row successor '+id);
 assert.deepEqual(s.before,previous,'previous sealed full-row identity '+id);
 return s.before;
}
