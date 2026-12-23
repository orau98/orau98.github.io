import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const bytes=fs.readFileSync(new URL('../../data/source_audits/aphid-original-nomenclature-237-2026-12-23.json',import.meta.url));
assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),'7f69d79f9fba08004b2e66c34171335260abe62a53de5b6ff6ee46d9ed918d2e');
export const aphidLedger=JSON.parse(bytes);
assert.equal(aphidLedger.base_commit,'17132369994f0aed7df3654998b93bdaca01183b');
assert.equal(aphidLedger.changes.length,237);
export const aphidExact=new Map(aphidLedger.changes.map(r=>[r.id,r]));
assert.equal(aphidExact.size,237);
export const exactAphidRow=(row,expected)=>Boolean(row)&&Object.keys(row).filter(k=>k!=='__recordIndex').length===Object.keys(expected).length&&Object.entries(expected).every(([k,v])=>row[k]===v);
export const p0AphidSuccessors=new Set(['species-21344','species-21364','species-21368','species-21389','species-21413','species-21419']);
export const additionalAphidSuccessor='species-21349';
// Full-row predecessor seals in two additional historical audits. These
// six exact IDs are the only overlap with the new 237-row ledger.
export const standaloneAphidSuccessors=new Set(['species-21531','species-21457','species-21458','species-21466','species-21440']);
export const followingAphidSuccessor='species-21502';
for (const id of [...p0AphidSuccessors,additionalAphidSuccessor,...standaloneAphidSuccessors,followingAphidSuccessor]) {
 const row=aphidExact.get(id);
 assert.equal(row.before.insect_id,id);
 assert.equal(row.after.insect_id,id);
 assert.equal(row.before.subfamily,'Aphidinae');
 assert.equal(row.before.subfamily_jp,'亜科');
 assert.deepEqual(row.after,{...row.before,subfamily_jp:'アブラムシ亜科'});
}
export function projectAphidSuccessor(actual,id,legacyApproved) {
 const s=aphidExact.get(id);
 assert.ok(s);
 assert.ok(exactAphidRow(actual,s.after),'original-image successor exact row: '+id);
 assert.ok(Object.entries(legacyApproved).every(([k,v])=>s.before[k]===v),'predecessor evidence: '+id);
 return s.before;
}
