import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const raw=fs.readFileSync(new URL('../../data/source_audits/a-sc32-original-2026-12-25.json',import.meta.url));
assert.equal(createHash('sha256').update(raw).digest('hex'),'6d8a1903c5d74192c235377713494c11e79d25247f9e32e4bfa471d0e7b7782f');
const ledger=JSON.parse(raw),changes=new Map(ledger.changes.map(z=>[z.id,z]));assert.equal(changes.size,32);
const ids=new Set(['species-4563','species-4569','species-4577','species-4585','species-4604','species-4638','species-4654','species-4656','species-4671','species-5398','species-5404','species-5416']);
export function projectASc32SugiHistoricalTaxon(row){
 if(!ids.has(row?.insect_id))return row;
 const c=changes.get(row.insect_id);assert.ok(c);
 const {__recordIndex:_index,...actual}=row;assert.deepEqual(actual,c.after,'Authenticated exact SC successor '+c.id);
 assert.deepEqual(Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]),['scientific_name']);
 return {...c.before};
}
