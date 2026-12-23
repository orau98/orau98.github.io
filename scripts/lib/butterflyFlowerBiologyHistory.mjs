import assert from 'node:assert/strict';
const before={
  "record_id": "hostplant-000150",
  "insect_id": "species-0165",
  "plant_name": "ヤマヤナギ",
  "plant_family": "ヤナギ科",
  "observation_type": "野外（国内）",
  "plant_part": "葉",
  "life_stage": "幼虫",
  "reference": "日本産蛾類標準図鑑3",
  "notes": ""
};
const after={
  "record_id": "hostplant-000150",
  "insect_id": "species-0165",
  "plant_name": "ヤマヤナギ",
  "plant_family": "ヤナギ科",
  "observation_type": "野外（国内）",
  "plant_part": "子房",
  "life_stage": "幼虫",
  "reference": "日本産蛾類標準図鑑3",
  "notes": "1齢幼虫は子房内で胚珠などの組織を摂食し、2齢になると寄主を離れ枯れ葉を食べる（標準図鑑3 p105）"
};
assert.deepEqual(Object.keys(before).filter(k=>before[k]!==after[k]).sort(),['notes','plant_part']);
// ONLY for historical old opposite-role row equality, never project actual data or new records.
export function projectOldButterflyFlowerRole(row) {
  if(row?.record_id!=='hostplant-000150') return row;
  assert.deepEqual(row,after,'exact biological successor required');
  return {...before};
}
export function checkButterflyFlowerBiologySuccessor(rows) {
  const selected=rows.filter(row=>row.record_id==='hostplant-000150');
  assert.equal(selected.length,1);
  const [row]=selected;
  assert.deepEqual(projectOldButterflyFlowerRole(row),before);
  assert.throws(()=>projectOldButterflyFlowerRole(before),/exact biological successor/);
  for(const k of Object.keys(after)) assert.throws(()=>assert.deepEqual(projectOldButterflyFlowerRole({...after,[k]:after[k]+' altered'}),before),undefined,k);
  assert.throws(()=>assert.deepEqual(projectOldButterflyFlowerRole(undefined),before));
  for(const r of rows) if(r.record_id!==after.record_id) assert.strictEqual(projectOldButterflyFlowerRole(r),r);
}
