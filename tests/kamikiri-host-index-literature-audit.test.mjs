import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';

import Papa from 'papaparse';
import { readPlantNameAudit } from '../scripts/lib/plantNameHistory.mjs';
import { projectKamikiriIndexConditionSuccessor } from './helpers/kamikiri-residual10-successor.mjs';

const readCsv = (filePath) => {
  const parsed = Papa.parse(fs.readFileSync(filePath, 'utf8').replace(/^\ufeff/, ''), {
    header: true,
    skipEmptyLines: true,
  });
  assert.deepEqual(parsed.errors, [], `${filePath} should parse cleanly`);
  return parsed.data;
};

const auditRows = readCsv('data/source_audits/japanese-longhorn-beetles-2007-host-index.csv');
const insectRows = readCsv('normalized_data/insects.csv');
const hostRows = readCsv('normalized_data/hostplants.csv');
const boundary = JSON.parse(fs.readFileSync(
  'data/source_audits/japanese-longhorn-beetles-2007-host-index-boundary-2026-12-15.json',
  'utf8',
));
const boundaryByRecordId = new Map(
  boundary.records.map((row) => [row.record_id, row]),
);
const bridges = JSON.parse(fs.readFileSync(
  'data/source_audits/japanese-longhorn-beetles-2007-host-index-name-bridges-2026-12-15.json',
  'utf8',
));
const correctableByRecordId = new Map(
  [...boundary.records, ...bridges.records].map((row) => [row.record_id, row]),
);
const stableRowHash = (row) => crypto.createHash('sha256')
  .update(JSON.stringify(Object.fromEntries(Object.entries(row).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0))))
  .digest('hex');
const noteRows = readCsv('normalized_data/general_notes.csv');
const report = JSON.parse(fs.readFileSync('reports/kamikiri_hostplant_list.json', 'utf8'));
const insectsById = new Map(insectRows.map((row) => [row.insect_id, row]));
const hostsByRecordId = new Map(hostRows.map((row) => [row.record_id, row]));
const reportByEvidenceKey = new Map(
  report.results
    .filter((row) => row.insect_id && Number.isInteger(row.source_ocr_line))
    .map((row) => [
      `${row.insect_id}\u0000${row.source_ocr_line}\u0000${row.match_method}`,
      row,
    ]),
);

test('寄主植物索引の全目視監査判断をページ・OCR行付きで保持する', () => {
  assert.equal(auditRows.length, 1895);
  assert.equal(auditRows.filter((row) => row.decision === 'include').length, 1650);
  assert.equal(auditRows.filter((row) => row.decision === 'exclude_ocr_or_boundary').length, 101);
  assert.equal(auditRows.filter((row) => row.decision === 'needs_review').length, 144);
  const derivedBaseRows = auditRows.filter((row) => row.match_method === 'exact_derived_base_name');
  assert.equal(derivedBaseRows.length, 597);
  assert.equal(derivedBaseRows.filter((row) => row.decision === 'include').length, 425);
  assert.equal(derivedBaseRows.filter((row) => row.decision === 'exclude_ocr_or_boundary').length, 34);
  assert.equal(derivedBaseRows.filter((row) => row.decision === 'needs_review').length, 138);
  assert.equal(new Set(auditRows.map((row) => row.audit_id)).size, auditRows.length);
  assert.equal(report.summary.unreviewed_new_candidates, 0);

  for (const row of auditRows) {
    assert.equal(row.canonical_reference, '日本産カミキリムシ');
    assert.equal(row.source_pdf_sha256, '52299895c14c1fd1c74279dca00f6fd9ba64d36d69e3bf3dd9c3a29a92802e77');
    assert.equal(row.ocr_sha256, 'efb17b5912fbb2c144dab4d99924dbc341e8f64054be7909dd7818cad155bef2');
    assert.equal(insectsById.get(row.insect_id)?.japanese_name, row.current_japanese_name);
    if (row.match_method === 'exact_derived_base_name' && row.decision !== 'exclude_ocr_or_boundary') {
      assert.equal(
        row.current_japanese_name.replace(/\s+(?:基亜種|亜種\d*|[A-Z].+亜種).*$/u, '').trim(),
        row.source_japanese_name,
        `${row.audit_id} should retain the visually reviewed base-name mapping`,
      );
      assert.match(row.review_note, /索引/);
    }
    const reportRow = reportByEvidenceKey.get(
      `${row.insect_id}\u0000${row.source_ocr_line}\u0000${row.match_method}`,
    );
    assert.ok(reportRow, `${row.audit_id} should retain a source-ledger evidence row`);
    assert.equal(reportRow.audit_id, row.audit_id, `${row.audit_id} report audit_id`);
    assert.equal(reportRow.audit_decision, row.decision, `${row.audit_id} report decision`);
  }
});

test('元索引台帳1650組と、ポプラ・アベマキ・クワ類・ソウザンハイノキの訂正を照合', () => {
  const corrections = readPlantNameAudit().records;
  const poplarId = 'host-kamikiri-host-index-p182-l16732-species-22764';
  const poplar = corrections.find(r => r.record_id === poplarId);
  assert.equal(poplar.printed_page, '696');
  assert.equal(poplar.pdf_page, 353);
  assert.equal(poplar.original.insect_id, 'species-22764');
  assert.equal(poplar.original.plant_name, 'ウラジロハコヤナギとヤマナラシの交雑種');
  assert.equal(poplar.original.life_stage, '幼虫');
  assert.deepEqual(poplar.reviewed, { ...poplar.original, plant_name: '214号種ポプラ', life_stage: '' });
  assert.deepEqual(hostsByRecordId.get(poplarId), poplar.reviewed);
  const oak = corrections.find(r => r.record_id === 'host-KDB-0122');
  assert.equal(oak.printed_page, '712');
  assert.equal(oak.pdf_page, 361);
  assert.equal(oak.original.insect_id, 'species-22988');
  assert.equal(oak.original.plant_name, 'ツクバネガシ');
  assert.deepEqual(oak.reviewed, { ...oak.original, plant_name: 'アベマキ' });
  assert.deepEqual(hostsByRecordId.get(oak.record_id), oak.reviewed);
  const duplicates = new Map(corrections
    .filter(r => r.record_id.startsWith('host-kamikiri-') && r.original?.plant_name === 'ソウザンハイノキ')
    .map(r => [r.record_id, r]));
  assert.equal(duplicates.size, 6);
  const mulberry = new Map(corrections
    .filter(r => r.record_id.startsWith('host-kamikiri-derived-base-') && r.original?.plant_family === 'クワ科')
    .map(r => [r.record_id, r]));
  assert.deepEqual([...mulberry.values()].map(r => r.original.insect_id).sort(),
    ['species-21904', 'species-22047', 'species-22633']);
  for (const { original, reviewed, printed_page } of mulberry.values()) {
    assert.deepEqual(hostsByRecordId.get(original.record_id), reviewed);
    if (original.insect_id === 'species-22633') {
      assert.equal(printed_page, '718');
      assert.equal(original.plant_name, 'ヤマグワ');
      assert.match(reviewed.notes, /アトモンチビカミキリ.*亜種の区別なし/);
      assert.deepEqual(reviewed, { ...original, notes: reviewed.notes });
    } else {
      assert.equal(printed_page, '719');
      assert.equal(original.plant_name, 'ハチジョウグワ');
      assert.deepEqual(reviewed, { ...original, plant_name: 'クワ類', notes: '原書の見出しはクワ類（Moraceae spp.）' });
    }
  }
  for (const row of auditRows) {
    const recordId = `host-${row.audit_id}`;
    const host = hostsByRecordId.get(recordId);
    if (row.decision !== 'include') {
      assert.equal(host, undefined, `${row.audit_id} must not be published`);
      continue;
    }
    if (duplicates.has(recordId)) {
      const correction = duplicates.get(recordId);
      assert.equal(correction.printed_page, '763');
      assert.equal(correction.pdf_page, 386);
      assert.equal(correction.reviewed, null);
      assert.equal(host, undefined, recordId);
      assert.equal(row.plant_name, 'ソウザンハイノキ');
      assert.equal(row.insect_id, correction.original.insect_id);
      const remaining = hostRows.filter(r => r.insect_id === row.insect_id &&
        r.reference === '日本産カミキリムシ' && ['ソウザンハイノキ', 'サワフタギ'].includes(r.plant_name));
      assert.deepEqual(remaining.map(r => [r.record_id, r.plant_name]),
        [[correction.related_record, 'サワフタギ']], recordId);
      duplicates.delete(recordId);
      continue;
    }
    assert.ok(host, `${row.audit_id} should be published`);
    const sourceBoundary = correctableByRecordId.get(recordId);
    if (sourceBoundary) {
      assert.equal(row.plant_name, boundary.from_plant);
      assert.equal(host.life_stage, '', `${row.audit_id}:寄主索引では発育段階不明`);
    }
    const previous = recordId === poplarId ? poplar.original
      : recordId === oak.record_id ? oak.original : mulberry.get(recordId)?.original ?? host;
    const originalHost = projectKamikiriIndexConditionSuccessor(previous, recordId);
    assert.deepEqual(
      {
        insect_id: originalHost.insect_id,
        plant_name: originalHost.plant_name,
        plant_family: originalHost.plant_family,
        plant_part: originalHost.plant_part,
        reference: originalHost.reference,
      },
      {
        insect_id: row.insect_id,
        plant_name: sourceBoundary ? boundary.to_plant : row.plant_name,
        plant_family: row.plant_family,
        plant_part: '',
        reference: '日本産カミキリムシ',
      },
      row.audit_id,
    );
  }
  assert.equal(duplicates.size, 0);
});

test('文献データがあるカミキリムシに未入力表示を残さない', () => {
  const linkedInsectIds = new Set([
    ...hostRows.map((row) => row.insect_id),
    ...noteRows.map((row) => row.insect_id),
  ]);
  const staleRows = insectRows.filter((row) =>
    row.family === 'Cerambycidae' &&
    linkedInsectIds.has(row.insect_id) &&
    /食草・生態情報は未入力/u.test(row.notes || '')
  );
  assert.deepEqual(staleRows, []);
});

test('p.705の植物見出し訂正は原台帳を保持し、原典学名一致と重複なしの21行だけに適用する', () => {
  assert.equal(boundary.source, '日本産カミキリムシ（2007）');
  assert.equal(boundary.source_sha256, '452839944d1918e64525c36468b118494af0e3f0414531def453e446521923c4');
  assert.equal(boundary.printed_page, 705);
  assert.equal(boundary.pdf_page, 357);
  assert.equal(boundary.from_plant, 'クリ類');
  assert.equal(boundary.to_plant, 'スダジイ');
  assert.match(boundary.proof_panel_sha256, /^[a-f0-9]{64}$/u);
  assert.equal(boundary.records.length, 21);
  assert.equal(boundaryByRecordId.size, boundary.records.length);
  const originalById = new Map(auditRows.map((row) => [`host-${row.audit_id}`, row]));
  const canonicalAliases = new Set(['スダジイ', 'イタジイ', 'スダジイ（イタジイ）', 'Castanopsis sieboldii', 'Castanopsis sieboldii var. sieboldii']);
  for (const correction of boundary.records) {
    const { record_id: id, insect_id: insectId, scientific_name: scientificName } = correction;
    const old = originalById.get(id);
    const row = hostsByRecordId.get(id);
    const insect = insectsById.get(insectId);
    assert.equal(old?.decision, 'include', id);
    assert.equal(old.insect_id, insectId, id);
    assert.equal(old.plant_name, 'クリ類', id);
    assert.equal(insect && [insect.genus, insect.species, insect.subspecies].filter(Boolean).join(' '), scientificName, id);
    assert.equal(row?.plant_name, 'スダジイ', id);
    assert.equal(row.insect_id, insectId, id);
    assert.equal(row.life_stage, '', id);
    assert.equal(row.observation_type, '文献', id);
    assert.equal(row.plant_part, '', id);
    assert.equal(stableRowHash(row), correction.after_row_sha256, id);
    assert.equal(stableRowHash({ ...row, plant_name: 'クリ類', life_stage: '幼虫' }), correction.before_row_sha256, id);
    assert.deepEqual(hostRows.filter((host) =>
      host.insect_id === insectId && canonicalAliases.has(host.plant_name)
    ).map((host) => host.record_id), [id]);
  }
  const longhorn = hostsByRecordId.get(boundary.retain_record_id);
  assert.equal(longhorn?.plant_name, 'クリ類');
  assert.equal(longhorn?.reference, '日本産カミキリムシ');
  const taxon = insectsById.get(longhorn.insect_id);
  assert.equal([taxon.genus, taxon.species].join(' '), 'Batocera lineolata');
});

test('p.705の追加2組のみ名義種の典拠を持ち、別のクリや保留行を変えない', () => {
  const expected = new Map([
    ['host-kamikiri-host-index-184-191-0194', ['species-21933', 'Massicus raddei', 'Neocerambyx raddei']],
    ['host-kamikiri-host-index-184-191-0180', ['species-21988', 'Chlorophorus japonicus', 'Humeromaculatus japonicus']],
  ]);
  assert.equal(bridges.mode, 'nominal-name-bridges');
  assert.equal(bridges.printed_page, 705);
  assert.equal(bridges.pdf_page, 357);
  assert.equal(bridges.proof_panel_sha256, boundary.proof_panel_sha256);
  assert.equal(bridges.records.length, expected.size);
  assert.equal(correctableByRecordId.size, boundary.records.length + expected.size);
  assert.equal(bridges.protected_existing_records.length, 4);
  assert.equal(bridges.held_records.length, 2);
  const legacyById = new Map(auditRows.map((row) => [`host-${row.audit_id}`, row]));
  const canonicalAliases = new Set(['スダジイ', 'イタジイ', 'スダジイ（イタジイ）',
    'Castanopsis sieboldii', 'Castanopsis sieboldii var. sieboldii']);
  for (const { record_id: id, ...record } of bridges.records) {
    assert.deepEqual([record.insect_id, record.printed_name, record.scientific_name], expected.get(id), id);
    assert.equal(legacyById.get(id)?.plant_name, 'クリ類', id);
    const host = hostsByRecordId.get(id);
    assert.equal(host?.plant_name, 'スダジイ', id);
    assert.equal(host.life_stage, '', id);
    assert.equal(stableRowHash(host), record.after_row_sha256, id);
    assert.equal(stableRowHash({ ...host, plant_name: 'クリ類', life_stage: '幼虫' }), record.before_row_sha256, id);
    assert.deepEqual(hostRows.filter((row) => row.insect_id === record.insect_id &&
      canonicalAliases.has(row.plant_name)).map((row) => row.record_id), [id], id);
  }
  for (const record of [...bridges.protected_existing_records, ...bridges.held_records]) {
    const host = hostsByRecordId.get(record.record_id);
    assert.equal(host.insect_id, record.insect_id);
    assert.equal(stableRowHash(host), record.row_sha256, record.record_id);
    assert.ok(!correctableByRecordId.has(record.record_id), record.record_id);
  }
  assert.deepEqual(fs.readFileSync('normalized_data/hostplants.csv'), fs.readFileSync('public/hostplants.csv'));
});
