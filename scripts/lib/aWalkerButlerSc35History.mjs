import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const raw=fs.readFileSync(new URL('../../data/source_audits/a-walker-butler-sc35-original-2026-12-25.json',import.meta.url));
assert.equal(createHash('sha256').update(raw).digest('hex'),'f6d56801b371933810700e1b9ef711d638ee051932c9d28d4dd019e750f00816');
const ledger=JSON.parse(raw),changes=new Map(ledger.changes.map(z=>[z.id,z]));
assert.equal(changes.size,35);
const scopeIds={
  sugi:new Set(['species-4555','species-4570','species-4581','species-4632','species-4646','species-4660','species-4681','species-4688','species-4691','species-4880','species-4930','species-5405','species-5410','species-5413','species-5417']),
  flower:new Set(['species-4763','species-4791']),
};
// Only historically sealed exact rows are projected; this does not mutate any source CSV.
export function projectWalkerButlerSc35HistoricalTaxon(row,scope){
 const ids=scopeIds[scope];assert.ok(ids,'Unknown historical scope');
 if(!ids.has(row?.insect_id))return row;
 const c=changes.get(row.insect_id);assert.ok(c);
 const {__recordIndex:_index,...actual}=row;assert.deepEqual(actual,c.after,'Authenticated exact SC successor '+c.id);
 assert.deepEqual(Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]),['scientific_name']);
 return {...c.before};
}
