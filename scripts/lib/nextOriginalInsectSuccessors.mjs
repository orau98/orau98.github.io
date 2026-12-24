import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
const raw=fs.readFileSync(new URL('../../data/source_audits/next-original-insects-2026-12-23.json',import.meta.url));
assert.equal(createHash('sha256').update(raw).digest('hex'),'5e6e4ea54178d742c13cfa67378f17e40fb66b2c05826e80dadd3455ea4537ee','Next nomenclature ledger changed');
const ledger=JSON.parse(raw);
assert.deepEqual(ledger.counts,{modified:58,removed:0});
assert.equal(ledger.changes.length,58);
const changes=new Map(ledger.changes.map(c=>[c.id,c]));
assert.equal(changes.size,58);
const exact=(actual,expected)=>actual && Object.keys(actual).filter(k=>k!=='__recordIndex').length===Object.keys(expected).length && Object.keys(expected).every(k=>actual[k]===expected[k]);
// Project only complete exact authenticated successor rows to the historical
// identity expected by the sealed older audit, without modifying source data.
const followingRaw=fs.readFileSync(new URL('../../data/source_audits/following-original-insects-2026-12-23.json',import.meta.url));
assert.equal(createHash('sha256').update(followingRaw).digest('hex'),'82fd61a464df37c9c59ded37e4ab78239b43b587874807a149c11d352dc94122','Following nomenclature ledger changed');
const followingLedger=JSON.parse(followingRaw);
assert.deepEqual(followingLedger.counts,{modified:14,removed:0});
assert.equal(followingLedger.changes.length,14);
const following=new Map(followingLedger.changes.map(c=>[c.id,c]));
assert.equal(following.size,14);
export function priorNextInsect(row) {
  const successor=following.get(row?.insect_id);
  if(successor && exact(row,successor.after)) {
    assert.ok(successor.evidence);assert.equal(successor.before.insect_id,successor.id);
    row={...successor.before};
  }
  const entry=changes.get(row?.insect_id);
  if(!entry || !exact(row,entry.after))return row;
  assert.ok(entry.evidence);assert.equal(entry.before.insect_id,entry.id);
  return {...entry.before};
}
