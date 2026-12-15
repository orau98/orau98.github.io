import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Papa from 'papaparse';

import { convertNormalizedDataToStandardFormat } from '../src/utils/normalizedDataParser.js';
import {
  getHostPlantNoteCleanup,
  getPublicHostPlantEvidenceNotes,
  getPublicHostPlantNote,
  getPublicHostPlantSectionNote,
  getPublicHostPlantNoteSegments,
  isInternalHostPlantNoteSegment,
} from '../src/utils/publicHostPlantNotes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.join(__dirname, '..');

const parseCsv = (relativePath) => {
  const text = fs.readFileSync(path.join(ROOT, relativePath), 'utf-8');
  return Papa.parse(text.replace(/\r\n/g, '\n').replace(/\r/g, '\n'), {
    header: true,
    skipEmptyLines: true,
  }).data;
};

test('host plant note filter removes OCR audit metadata', () => {
  assert.equal(isInternalHostPlantNoteSegment('OCR索引:19918'), true);
  assert.equal(isInternalHostPlantNoteSegment('19919-19923'), true);
  assert.equal(isInternalHostPlantNoteSegment('OCR名=イシガキトゲウスバカミキリ'), true);
  assert.equal(isInternalHostPlantNoteSegment('curated cleanup 2026-06-25'), true);
  assert.equal(isInternalHostPlantNoteSegment('curated long-block cleanup 2026-06-26'), true);

  assert.deepEqual(
    getPublicHostPlantNoteSegments('OCR索引:19918/19919-19923; OCR名=イシガキトゲウスバカミキリ'),
    [],
  );
  assert.equal(
    getPublicHostPlantNote('葉裏に潜る / OCR索引:19918/19919-19923; OCR名=テスト'),
    '葉裏に潜る',
  );
});

test('host plant note filter removes source locators and redundant structured labels', () => {
  for (const segment of [
    '図鑑4 p.155',
    '掲載頁: 31-32',
    'PDF本文で確認',
    '記録地域: 海外（韓国）',
    '地域根拠: Host trees欄に(Korea)と明記',
    '原著植物名: Picea jezoensis',
    'YList採用名: Picea jezoensis var. jezoensis',
    '寄主根拠: 原著のHost trees欄',
    '海外記録',
    '国外記録',
    'ヨーロッパ',
    'ヨーロッパの記録',
    'ヨーロッパの記録（horseshoe vetch）',
    '中国で記録、日本では未確認',
    '台湾記録',
    'ロシア記録',
    'オーストラリア記録',
    '北アメリカ',
    'マレー半島',
    'パラワン島',
    'ラオス',
    '朝鮮半島',
    '日本での寄主植物は未確認',
  ]) {
    assert.equal(isInternalHostPlantNoteSegment(segment), true, segment);
  }

  assert.equal(
    getPublicHostPlantNote('図鑑4 p.155 / 国外記録 / 葉裏に潜る'),
    '葉裏に潜る',
  );
  assert.equal(
    getPublicHostPlantNote('記録地域: 海外（韓国） / 原著植物名: Picea jezoensis / 掲載頁: 12'),
    '',
  );
});

test('host plant section notes hide source bookkeeping and no-data placeholders', () => {
  assert.equal(
    getPublicHostPlantSectionNote('日本列島の甲虫全種目録(2026)参照。食草・生態情報は未入力。'),
    '',
  );
  assert.equal(
    getPublicHostPlantSectionNote('日本列島の甲虫全種目録(2026)参照。寄主植物情報は日本産カミキリムシにもとづく。'),
    '',
  );
  assert.equal(
    getPublicHostPlantSectionNote('葉裏に潜る。日本列島の甲虫全種目録(2026)参照。'),
    '葉裏に潜る',
  );
  assert.equal(
    getPublicHostPlantSectionNote('材中で越冬。日本列島の甲虫全種目録(2026)参照。'),
    '材中で越冬',
  );
  assert.equal(
    getPublicHostPlantSectionNote(
      '日本列島の甲虫全種目録2026年版 キクイムシ亜科 No.157（2026-07-10参照）。国内分布: HOK, HON, SHI。国外分布: Korea, China。',
    ),
    '',
  );
});

test('編集作業の文だけを除き、異名、文献の適用範囲、飼育結果を残す', () => {
  const audit = '『日本産カミキリムシ』(2007)の原典ページを再監査済み';
  assert.equal(getPublicHostPlantSectionNote('旧名 Gaurotes aureopurpurea をシノニムとして整理。' + audit + '。'),
    '旧名 Gaurotes aureopurpurea をシノニムとして整理');
  for (const memo of [
    audit,
    '本文の156と列挙146の差は解消できないため、実際に列挙された146件だけを採用',
    'Camellia sinensisだけはRemarks欄の日本記録により国内・明記へ上書き',
  ]) {
    assert.equal(getHostPlantNoteCleanup(memo).note, memo);
    assert.equal(getPublicHostPlantNote(memo), '');
    const notes = '基亜種の記録に基づく / ' + memo + ' / 飼育で1頭が羽化';
    assert.deepEqual(getPublicHostPlantEvidenceNotes([{ notes }]), ['基亜種の記録に基づく', '飼育で1頭が羽化']);
  }
  assert.equal(getPublicHostPlantNote('該当頁 471 / 野外で摂食を確認'), '該当頁 471 / 野外で摂食を確認');
  const teaNote = 'Camellia sinensisだけはRemarks欄の日本記録により国内・明記へ上書き';
  assert.deepEqual(getPublicHostPlantEvidenceNotes([{ name: 'アラカシ', notes: teaNote }]), []);
  assert.deepEqual(getPublicHostPlantEvidenceNotes([{ name: 'チャノキ', notes: teaNote }]),
    ['原著の備考欄に、日本でのチャノキの寄主記録がある']);
});

test('文献の判読や学名に不確かさがある記録には、その根拠を表示する', () => {
  const insect = parseCsv('normalized_data/insects.csv').filter(row => row.insect_id === 'species-4399');
  const note = parseCsv('normalized_data/general_notes.csv').find(row => row.record_id === 'note-1005451');
  const proof = parseCsv('data/source_audits/general-note-original-recheck-2026-12-15.csv')
    .find(row => row.row_id === note.record_id);
  assert.equal(proof.insect_id, 'species-4399');
  assert.equal(proof.status, 'original_image_verified');
  assert.equal(proof.printed_page, '311');
  // 旧OCRのように判読が難しい段階では、その留保を読者に伝える。
  const earlier = { ...note, content: proof.before, page: proof.old_page };
  const historical = convertNormalizedDataToStandardFormat(insect, [], [earlier]).moths[0];
  assert.match(historical.generalNotes[0].content, /奄美大島で1個体.+読み取りには不確か/);
  assert.equal(historical.generalNotes[0].reference, note.reference);
  // 第1巻311頁、シタベニチビナミシャクの見出し直下。現在の個体数とはしない。
  const moth = convertNormalizedDataToStandardFormat(insect, [], [note]).moths[0];
  assert.equal(moth.generalNotes[0].content, '本書では、日本産は1983年に奄美大島で採集された雌1頭のみとされている。');
  assert.equal(moth.generalNotes[0].reference, '日本産蛾類標準図鑑1');
  assert.equal(moth.generalNotes[0].page, '311');
  const host = parseCsv('normalized_data/hostplants.csv').find(row => row.record_id === 'hostplant-SC-N64-COMP-01');
  const published = getPublicHostPlantNote(host.notes);
  assert.match(published, /Acacia mollisima Willd\./);
  assert.match(published, /Acacia mollissima auct\. non Willd\./);
  assert.match(published, /原著とは学名の綴りと著者名が異なる/);
});

test('normalized hostplant conversion does not expose OCR metadata in public records', () => {
  const converted = convertNormalizedDataToStandardFormat(
    [
      {
        insect_id: 'species-test',
        japanese_name: 'テストカミキリ',
        scientific_name: 'Testus testus',
        family: 'Cerambycidae',
        family_jp: 'カミキリムシ科',
        notes: '日本列島の甲虫全種目録(2026)参照。『日本産カミキリムシ』(2007)の原典ページを再監査済み。',
      },
    ],
    [
      {
        record_id: 'hostplant-test-1',
        insect_id: 'species-test',
        plant_name: 'クロガネモチ',
        plant_family: 'モチノキ科',
        observation_type: '文献',
        plant_part: '葉',
        life_stage: '幼虫',
        reference: '日本産カミキリムシ',
        notes: 'OCR索引:19918/19919-19923; OCR名=テストカミキリ',
      },
      {
        record_id: 'hostplant-test-2',
        insect_id: 'species-test',
        plant_name: 'モチノキ',
        plant_family: 'モチノキ科',
        observation_type: '文献',
        plant_part: '葉',
        life_stage: '幼虫',
        reference: '日本産カミキリムシ',
        notes: '葉裏に潜る / OCR索引:19895/19896-19903',
      },
    ],
    [],
  );

  const target = converted.longhornbeetles.find((item) => item.id === 'species-test');
  assert.ok(target);
  assert.equal(target.notes, '');
  assert.deepEqual(
    target.hostPlantsDetailed.map((record) => record.notes),
    ['', '葉裏に潜る'],
  );
});

test('hostplants CSV files do not contain internal OCR or cleanup notes', () => {
  ['normalized_data/hostplants.csv', 'public/hostplants.csv'].forEach((csvPath) => {
    const offenders = parseCsv(csvPath).filter((row) => {
      const notes = row.notes || '';
      return getHostPlantNoteCleanup(notes).note !== notes;
    });
    assert.equal(
      offenders.length,
      0,
      `${csvPath} should not contain visitor-facing internal hostplant notes`,
    );
  });
});

test('overseas status is structured and is not repeated in visitor-facing notes', () => {
  const corrected = new Map([
    ['hostplant-004211', '国外'],
    ['hostplant-004212', '国外'],
    ['hostplant-004213', '国外'],
    ['hostplant-004214', '国外'],
    ['hostplant-PDFAUDIT-20260710-0120', '野外（国外）'],
    ['hostplant-PDFAUDIT-20260710-0121', '野外（国外）'],
  ]);

  for (const csvPath of ['normalized_data/hostplants.csv', 'public/hostplants.csv']) {
    const rows = parseCsv(csvPath);
    const byId = new Map(rows.map((row) => [row.record_id, row]));
    for (const [recordId, observationType] of corrected) {
      const row = byId.get(recordId);
      assert.ok(row, `${csvPath}: missing ${recordId}`);
      assert.equal(row.observation_type, observationType, `${csvPath}: ${recordId}`);
      assert.equal(getPublicHostPlantNote(row.notes || ''), row.notes || '', `${csvPath}: ${recordId}`);
    }
  }
});

test('食草欄に飼育の成否と蛹による同定を残す', () => {
  const rows = parseCsv('normalized_data/hostplants.csv');
  const records = rows
    .filter(({ record_id }) => [
      'host-recheck-1837-adan',
      'host-recheck-1837-shimaguwa',
      'host-recheck-5331-tabunoki',
    ].includes(record_id))
    .map(({ notes }) => ({ notes }));

  const notes = getPublicHostPlantEvidenceNotes([
    ...records,
    { notes: '6月に羽化する / 冬は蛹で越冬する' },
  ]);

  assert.ok(notes.some((note) => note.includes('羽化せず、蛹の形態に基づく同定')));
  assert.ok(notes.some((note) => note.includes('1頭が羽化し、2頭は寄生')));
  assert.ok(notes.some((note) => note.includes('植物別の羽化成否は未記載')));
  assert.ok(!notes.includes('6月に羽化する'));
  assert.ok(!notes.includes('冬は蛹で越冬する'));
});
