import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Papa from 'papaparse';

import { projectInsectNotes } from '../src/utils/insectNoteRevisions.js';
import { buildInsectDetailNotes, getInsectSeasonMonths } from '../src/utils/insectDetailNotes.js';
import { convertNormalizedDataToStandardFormat } from '../src/utils/normalizedDataParser.js';

const readCsv = path => {
  const parsed = Papa.parse(fs.readFileSync(new URL(path, import.meta.url), 'utf8'), {
    header: true, skipEmptyLines: true,
  });
  assert.deepEqual(parsed.errors, []);
  return parsed.data;
};
const proof = new Map(readCsv('../data/source_audits/general-note-original-recheck-2026-12-15.csv')
  .map(row => [row.row_id, row]));
const rows = readCsv('../normalized_data/general_notes.csv');
const pdfHashes = {
  1: 'a1da23dc00aa23fedef36a31e046018744f3d5e648912c2267943cfc967f0450',
  2: 'c52627cf14bb7005ed9991e787e8486a4cea565a88aa33dd631fa56e0bf18f1e',
  3: '0986711dfc03d98d6d64ef5a9ef468fed776e645ec0df383b6efa016d2225033',
};
const byId = new Map(rows.map(row => [row.record_id, row]));
const insectRows = readCsv('../normalized_data/insects.csv');
const select = (...numbers) => numbers.map(number => byId.get('note-' + number));
const detail = (id, volume, page) => {
  const source = '日本産蛾類標準図鑑' + volume + ' p. ' + page;
  const subject = 'species-' + id;
  const [moth] = convertNormalizedDataToStandardFormat(
    insectRows.filter(row => row.insect_id === subject), [],
    rows.filter(row => row.insect_id === subject),
  ).moths;
  const { seasonRecords, ecologyNotes } = buildInsectDetailNotes(moth);
  const cited = list => list.filter(item => item.sources.includes(source)).map(item => item.content);
  return { season: cited(seasonRecords), ecology: cited(ecologyNotes),
    other: seasonRecords.filter(item => !item.sources.includes(source)),
    months: getInsectSeasonMonths(moth) };
};

test('旧版の表示補正に該当しなくなった7件と同頁の照合先は原画像台帳の訂正後の値に対応する', () => {
  // 表示結果を原典の代わりにしない。期待する掲載頁・見出しと原画像照合済みのCSVを突合する。
  for (const [id, volume, page, pdfPage, numbers] of [
    [3814, 1, 188, 96, [1001628]], [4399, 1, 311, 157, [1005451]],
    [5370, 2, 241, 121, [1002929]], [5793, 2, 311, 156, [1001470, 1004032]],
    [6056, 2, 358, 180, [1003278, 1003279]], [1278, 3, 273, 137, [999752, 999851, 1005956]],
  ]) {
    for (const row of select(...numbers)) {
      const entry = proof.get(row.record_id);
      assert.equal(entry.status, 'original_image_verified');
      assert.equal(entry.source_sha256, pdfHashes[volume]);
      assert.equal(entry.pdf_page, String(pdfPage));
      assert.equal(entry.printed_page, String(page));
      assert.equal(entry.new_insect_id, 'species-' + id);
      assert.equal(entry.source, '日本産蛾類標準図鑑' + volume);
      assert.deepEqual(row, { record_id: entry.row_id, insect_id: entry.new_insect_id, note_type: entry.field,
        content: entry.after, reference: entry.source, page: entry.printed_page, year: '' });
    }
  }
});

test('第1巻188頁の推定世代数を断定せず、311頁の雌1頭の採集を成虫期に変えない', () => {
  const northern = detail(3814, 1, 188);
  assert.equal(northern.season.length, 1);
  assert.match(northern.season[0], /北海道では5[〜～]6月.*本州.*四国.*高標高.*6[〜～]8月.*おそらく年1化/);
  assert.deepEqual(northern.months, [5, 6, 7, 8]);
  const single = detail(4399, 1, 311);
  assert.deepEqual(single.season, []);
  assert.deepEqual(single.months, []);
  assert.deepEqual(single.ecology, ['本書では、日本産は1983年に奄美大島で採集された雌1頭のみとされている。']);
});

test('第2巻241頁の偶産を常時発生とせず、311頁の越冬否定を生態欄に分離する', () => {
  const migrant = detail(5370, 2, 241);
  assert.equal(migrant.season.length, 1);
  assert.match(migrant.season[0], /3[〜～]9月.*偶産と考えられる/);
  assert.deepEqual(migrant.months, []);
  const green = detail(5793, 2, 311);
  assert.deepEqual(green.season, ['年1化で9月下旬〜11月に出現する。']);
  assert.deepEqual(green.ecology, ['成虫では越冬しない。']);
  assert.deepEqual(green.other, [{ content: '9〜11月', sources: ['日本の冬夜蛾 p. 57'] }]);
  assert.deepEqual(green.months, [9, 10, 11]);
});

test('第3巻273頁の成虫期と欧州の幼虫記載を分け、国外の9月・幼虫の5〜6月を国内成虫図に加えない', () => {
  const result = detail(1278, 3, 273);
  assert.equal(result.season.length, 1);
  assert.match(result.season[0], /北海道では7月下旬[～〜]8月上旬.*ヨーロッパでは7月中旬[～〜]9月末/);
  assert.equal(result.ecology.length, 1);
  assert.match(result.ecology[0], /ヨーロッパでは幼虫は5[～〜]6月.*寄主植物上.*蛹室/);
  assert.doesNotMatch(result.ecology[0], /繭|北海道|成虫/);
  assert.deepEqual(result.months, [7, 8]);
});

test('第2巻358頁の羽化・翌春の終期と成虫越冬・採集法を別々に1回ずつ表示する', () => {
  const winter = detail(6056, 2, 358);
  assert.deepEqual(winter.season, ['年1化。成虫は10～11月に羽化し、翌年4～5月頃まで見られる。']);
  assert.deepEqual(winter.ecology, ['成虫で越冬する。灯火や糖蜜で得られている。']);
  assert.deepEqual(winter.other, [{ content: '10〜11月羽化〜寒冷地では翌年5月', sources: ['日本の冬夜蛾 p. 76'] }]);
  assert.deepEqual(winter.months, [1, 2, 3, 4, 5, 10, 11, 12]);
});

test('同頁の全入力を必要とし、抜け・重複・変更があれば新規の集約を適用しない', () => {
  for (const ids of [[1001628], [1001470, 1004032], [1003278, 1003279], [999752, 999851, 1005956]]) {
    const input = select(...ids);
    const original = structuredClone(input);
    const display = projectInsectNotes(input);
    assert.notDeepEqual(display, input);
    assert.equal(display.length, ids.includes(999752) ? 2 : ids.length);
    assert.deepEqual(projectInsectNotes(display), display);
    assert.deepEqual(projectInsectNotes(input.toReversed()), display.toReversed());
    assert.deepEqual(input, original);
    function unchanged(sample) {
      // 旧来の独立した補正（1001470）だけは全項目が一致すれば元から有効。
      const expected = sample.map(row =>
        row === byId.get('note-1001470') ? { ...row, content: '年1化で9月下旬〜11月に出現する。' } : row);
      assert.deepEqual(projectInsectNotes(sample), expected);
    }
    for (const [index, row] of input.entries()) {
      unchanged(input.filter(item => item !== row));
      unchanged([...input, row]);
      for (const key of Object.keys(row)) {
        unchanged(input.with(index, { ...row, [key]: row[key] + '別記録' }));
      }
    }
  }
});
