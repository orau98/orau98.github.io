import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';
const raw=fs.readFileSync(new URL('../../data/source_audits/eutetrapha-nominate15-original-2026-12-24.json',import.meta.url));
assert.equal(createHash('sha256').update(raw).digest('hex'),'5a00e3375518cfcdfaffc9d25d32b0dc33fd2745b1f6da98803ed6ef06813669');
const ledger=JSON.parse(raw),archived=new Map(ledger.archive.map(c=>[c.before.record_id,c.before]));
assert.equal(archived.size,15);
const exact=(r,e)=>Boolean(r)&&Object.keys(r).length===Object.keys(e).length&&Object.entries(e).every(([k,v])=>r[k]===v);
// Read-only historical state: original July adds are superseded by exact
// December rank-specific archives. Never revive them in live source data.
export function priorEutetraphaNominateArchiveRows(rows,isCurrent){
 if(!isCurrent)return rows;
 const m=new Map(rows.map(r=>[r.record_id,r]));assert.equal(m.size,rows.length);
 for(const r of [...ledger.retained_same_insect_rows,...ledger.protected_positive_rows])assert.ok(exact(m.get(r.record_id),r),'Eutetrapha protected successor '+r.record_id);
 for(const [id,r] of archived){assert.ok(!m.has(id),'Eutetrapha superseded archive present '+id);assert.equal(r.insect_id,'species-22989');assert.equal(r.reference,'日本産カミキリムシ');}
 return [...rows,...archived.values()];
}
