import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const raw=fs.readFileSync(new URL('../../data/source_audits/aphid-author-followup6-original-2026-12-23.json',import.meta.url));
assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'904e130f8c847565420272d7c08d0609f714c05923fd048b1c34b9a16ba4d4a8');
export const author6Ledger=JSON.parse(raw);
export const author6Exact=new Map(author6Ledger.changes.map(r=>[r.id,r]));
export const exactAuthor6Row=(row,expected)=>Boolean(row)&&Object.keys(row).filter(k=>k!=='__recordIndex').length===Object.keys(expected).length&&Object.entries(expected).every(([k,v])=>row[k]===v);
export function projectAphidAuthor6Successor(actual,previous){
 const id=previous.insect_id;
 if(!author6Ledger.aphid237_successors.includes(id))return actual;
 const next=author6Exact.get(id);
 assert.ok(exactAuthor6Row(actual,next.after),'new sealed authority-only row '+id);
 assert.deepEqual(next.before,previous,'previous sealed 237 row '+id);
 return next.before;
}
