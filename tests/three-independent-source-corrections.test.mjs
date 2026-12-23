import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { parseCsv, toObjects } from '../scripts/lib/csvQuality.mjs';
import { bibliography, getBibliographyEntry } from '../src/utils/bibliography.js';
import { getCompactReferenceMeta, getSourceLink } from '../src/utils/sourceLinks.js';
import { getPublicHostPlantEvidenceNotes, getPublicHostPlantNote } from '../src/utils/publicHostPlantNotes.js';

const load = path => fs.readFileSync(new URL(path, import.meta.url));
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const raw = load('../normalized_data/hostplants.csv');
const rows = toObjects(parseCsv(raw.toString('utf8')));
const bytes = load('../data/source_audits/three-independent-source-corrections-2026-12-23.json');
const ledger = JSON.parse(bytes);
const exact = (row, expected) => row && Object.keys(row).filter(k => k !== '__recordIndex').length === Object.keys(expected).length && Object.entries(expected).every(([k,v]) => row[k] === v);

function validate(hosts, references) {
  const map = new Map(hosts.map(r => [r.record_id, r]));
  assert.equal(map.size, hosts.length);
  for (const c of ledger.host_changes) {
    assert.equal(c.before.record_id,c.id);assert.equal(c.after.record_id,c.id);
    assert.ok(c.evidence);assert.notDeepEqual(c.before,c.after);
    assert.ok(exact(map.get(c.id),c.after),c.id);
    const changed=Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]);
    assert.deepEqual(changed,c.id==='hostplant-906022'?['notes']:['reference']);
  }
  for (const c of ledger.bibliography_changes) {
    const found=references.filter(r=>r.key===c.key);
    assert.equal(found.length,1,c.key);
    for(const [k,v] of Object.entries(c.after))assert.deepEqual(found[0][k],v,c.key);
    if(c.host_record_unchanged)assert.ok(exact(map.get(c.host_record_unchanged.record_id),c.host_record_unchanged));
  }
}

test('three independent source corrections match the sealed successor and public mirror', () => {
  assert.equal(sha(bytes),'e1ab2389993c340462994fdad4a84d46ba202049c864c6a80a7ca1418f026c3d');
  assert.equal(ledger.base_commit,'bbb20000780fcd0f1e3e3f0ff8aeec35c2264d34');
  assert.deepEqual(ledger.counts,{host_modified:2,host_added:0,host_removed:0,bibliography_modified:2});
  assert.equal(ledger.host_changes.length,2);
  assert.equal(new Set(ledger.host_changes.map(c=>c.id)).size,2);
  assert.equal(ledger.bibliography_changes.length,2);
  assert.equal(new Set(ledger.bibliography_changes.map(c=>c.key)).size,2);
  assert.deepEqual(raw,load('../public/hostplants.csv'));
  validate(rows,bibliography);
  const historical=load('../data/source_audits/japanese-insect-literature-2026-12-01-part2.csv');
  assert.equal(sha(historical),'4196bf6f63b7b7a80d102ac43e9fd734b72844bc280c4204ea54df49391ed4ef');
  assert.equal(toObjects(parseCsv(historical.toString('utf8'))).find(r=>r.record_id==='host-literature2-20261201-164').source_pages,'1–4');
  assert.equal(ledger.bibliography_changes.find(c=>c.key==='ando-2025-sagra').historical_ledger.source_pages_after,'1–3');
});

test('source correction regressions reject each reverted or altered field', () => {
  for(const c of ledger.host_changes) {
    assert.throws(()=>validate(rows.map(r=>r.record_id===c.id?c.before:r),bibliography),{name:'AssertionError'},c.id);
  }
  for(const c of ledger.bibliography_changes) {
    assert.throws(()=>validate(rows,bibliography.map(r=>r.key===c.key?{...r,...c.before}:r)),{name:'AssertionError'},c.key);
  }
});

test('display preserves the limited overwintering evidence and corrected reference metadata', () => {
  const row=rows.find(r=>r.record_id==='hostplant-906022');
  const detail={recordId:row.record_id,name:row.plant_name,notes:getPublicHostPlantNote(row.notes,row.plant_name)};
  assert.deepEqual(getPublicHostPlantEvidenceNotes([detail]),row.notes.split(' / '));
  assert.doesNotMatch(row.notes,/生活環を完結することが確認された/);
  for(const k of ['observation_type','plant_part','life_stage'])assert.equal(row[k],'');
  const ref=getBibliographyEntry('野崎敦士,宮田彬 (1990)');
  assert.equal(ref?.key,'gekkan-mushi-nozaki-miyata-1990');
  assert.deepEqual(ref.authors,['野崎敦士','宮田彬']);
  assert.equal(ref.issue,'232');assert.equal(ref.pages,'10-12, pl. 1');
  assert.equal(getCompactReferenceMeta('野崎敦士,宮田彬 (1990)').label,'野崎敦士・宮田彬 (1990)');
  assert.equal(getBibliographyEntry('野崎敦士,宮田税 (1990)'),null);
  assert.equal(rows.some(r=>r.reference.includes('宮田税')),false);
  const sagra=getBibliographyEntry('ando-2025-sagra');
  assert.equal(sagra.pages,'1-3');assert.equal(sagra.issue,'59');
  assert.equal(getCompactReferenceMeta('ando-2025-sagra').pages,'1-3');
  assert.ok(getSourceLink('ando-2025-sagra').includes('SayabaneNS%2859%29.html'));
  const sagraRow=rows.find(r=>r.record_id==='host-literature2-20261201-164');
  assert.deepEqual(getPublicHostPlantEvidenceNotes([{recordId:sagraRow.record_id,name:sagraRow.plant_name,notes:sagraRow.notes}]),[sagraRow.notes]);
});
