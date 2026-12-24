import { projectExactBiologyPredecessor } from './citationBiologyHistory.mjs';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import assert from 'node:assert/strict';

const ledgerBytes = readFileSync(new URL('../../data/source_audits/dec23-exact-citation188-2026-12-23.json', import.meta.url));
assert.equal(createHash('sha256').update(ledgerBytes).digest('hex'), '29b829255140eab6715c1976147206f4e820a9abcb25d59738b6621e273d0c5e');
const { rekeys, direct, metadata } = JSON.parse(ledgerBytes);
assert.equal(rekeys.length, 134);
assert.equal(direct.length, 54);
assert.equal(metadata.length, 4);
const byId = new Map();
for (const {table, before, after} of rekeys) {
  assert.ok(['hostplants', 'general_notes'].includes(table));
  assert.equal(before.record_id, after.record_id);
  assert.ok(before.record_id);
  assert.ok(!byId.has(before.record_id));
  assert.notEqual(before.reference, after.reference);
  assert.deepEqual({...before, reference: after.reference}, after);
  const a = before.reference.split(';').map(x => x.trim());
  const b = after.reference.split(';').map(x => x.trim());
  assert.equal(a.length, b.length);
  assert.equal(a.filter((x,i) => x !== b[i]).length, 1);
  byId.set(before.record_id, {before, after});
}
// For historical audit comparisons only: never project a modified or partial row.
export function projectExactCitationPredecessor(row) {
  if (!row) return row;
  row = projectExactBiologyPredecessor(row);
  const entry = byId.get(row.record_id);
  if (!entry) return row;
  const {__recordIndex, ...plain} = row;
  if (!isDeepStrictEqual(plain, entry.after)) return row;
  return {...row, reference: entry.before.reference};
}
