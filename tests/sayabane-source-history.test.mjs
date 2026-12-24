import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { projectExactCitationPredecessor as project } from '../scripts/lib/sayabaneSourceHistory.mjs';

const {rekeys}=JSON.parse(readFileSync(new URL('../data/source_audits/dec23-exact-citation188-2026-12-23.json', import.meta.url)));
test('historical projections accept only exact sealed successors', () => {
  assert.equal(rekeys.length,134);
  for(const {before,after} of rekeys){
    assert.deepEqual(project(after), before, after.record_id);
    assert.strictEqual(project(before), before, after.record_id);
    const indexed={...after,__recordIndex:999};
    assert.deepEqual(project(indexed), {...before,__recordIndex:999}, after.record_id);
    for(const key of Object.keys(after)){
      const tampered={...after,[key]:after[key]+'__tampered'};
      assert.strictEqual(project(tampered),tampered,after.record_id+'/'+key);
    }
    const partial={record_id:after.record_id,reference:after.reference};
    assert.strictEqual(project(partial),partial,after.record_id);
  }
});
