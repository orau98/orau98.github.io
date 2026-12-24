import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';
const raw=fs.readFileSync(new URL('../../data/source_audits/glenea-nominate23-original-2026-12-24.json',import.meta.url));
assert.equal(createHash('sha256').update(raw).digest('hex'),'7319933baecbcfb544be66df497c42876db569aef71f24e891e364f92c97c024');
const ledger=JSON.parse(raw),archived=new Map(ledger.archive.map(c=>[c.before.record_id,c.before]));
assert.equal(archived.size,23);
const exact=(r,e)=>Boolean(r)&&Object.keys(r).length===Object.keys(e).length&&Object.entries(e).every(([k,v])=>r[k]===v);
// Read-only historical state: original July adds are superseded by exact
// December rank-specific archives. Never revive them in live source data.
export function priorGleneaNominateArchiveRows(rows,isCurrent){
 if(!isCurrent)return rows;
 const m=new Map(rows.map(r=>[r.record_id,r]));assert.equal(m.size,rows.length);
 for(const r of ledger.retained_same_insect_rows)assert.ok(exact(m.get(r.record_id),r),'Glenea protected successor '+r.record_id);
 for(const [id,r] of archived){assert.ok(!m.has(id),'Glenea superseded archive present '+id);assert.equal(r.insect_id,'species-23008');assert.equal(r.reference,'日本産カミキリムシ');}
 return [...rows,...archived.values()];
}
