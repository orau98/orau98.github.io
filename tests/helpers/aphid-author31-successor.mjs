import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const raw=fs.readFileSync(new URL('../../data/source_audits/aphid-author31-original-2026-12-23.json',import.meta.url));
assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'720b4de3a9b43f24f187dcb267c7236776710fa6e5392be2267d99c5df47903f');
export const aphidAuthor31Ledger=JSON.parse(raw);
export const aphidAuthor31Exact=new Map(aphidAuthor31Ledger.changes.map(r=>[r.id,r]));
export const exactAuthor31Row=(row,expected)=>Boolean(row)&&Object.keys(row).filter(k=>k!=='__recordIndex').length===Object.keys(expected).length&&Object.entries(expected).every(([k,v])=>row[k]===v);
// Nine exact authority-only successors to the historical Aphididae 237 sealed rows.
export function projectAphidAuthor31Successor(actual,previous){
 const id=previous.insect_id;
 if(!aphidAuthor31Ledger.aphid237_successors.includes(id))return actual;
 const next=aphidAuthor31Exact.get(id);
 assert.ok(exactAuthor31Row(actual,next.after),'new author-only sealed row '+id);
 assert.deepEqual(next.before,previous,'previous 237 sealed row '+id);
 return next.before;
}
