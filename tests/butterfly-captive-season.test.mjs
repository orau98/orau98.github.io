import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import Papa from 'papaparse';
import { convertNormalizedDataToStandardFormat } from '../src/utils/normalizedDataParser.js';
import {
  buildInsectDetailNotes, getInsectSeasonMonths, getInsectSeasonText, parseInsectDetailSeason,
} from '../src/utils/insectDetailNotes.js';

const id = 'species-20315';
const read = file => {
  const path = new URL('../normalized_data/' + file + '.csv', import.meta.url);
  const parsed = Papa.parse(fs.readFileSync(path, 'utf8'), { header: true, skipEmptyLines: true });
  assert.deepEqual(parsed.errors, []);
  return parsed.data.filter(row => row.insect_id === id);
};

test('クジャクチョウ：10月は山梨県下の飼育室の記録のみ。詳細・軽量一覧で野外の月に含めない', () => {
  const input = read('general_notes');
  const { butterflies } = convertNormalizedDataToStandardFormat(read('insects'), read('hostplants'), input);
  const insect = butterflies.find(entry => entry.id === id);
  assert.ok(insect);
  assert.deepEqual(insect.generalNotes.map(r => [r.recordId, r.type, r.page]).sort(), [
    ['note-1005088', '出現時期', '191'], ['note-1005092', '生態情報', '191'],
    ['note-shirozu-hara-j178-eco', '生態情報', '35'],
  ]);
  assert.deepEqual(insect.emergenceTimeDetailed.map(r => r.period), ['6～8月、8～9月']);
  const detail = buildInsectDetailNotes(insect);
  assert.equal(detail.ecologyNotes.length, 2);
  const captive = detail.ecologyNotes.find(r => r.sources.join(' ').includes('日本産蝶類標準図鑑'));
  const historical = detail.ecologyNotes.find(r => r.sources.join(' ').includes('原色日本蝶類幼虫大図鑑'));
  assert.match(captive.content, /飼育室での記録.*10月/);
  assert.match(captive.sources.join(' '), /日本産蝶類標準図鑑.*191/);
  assert.match(historical.content, /成虫で冬を越す/);
  assert.match(historical.sources.join(' '), /原色日本蝶類幼虫大図鑑.*第2巻.*35/);
  const periods = detail.seasonRecords.map(r => r.content);
  assert.deepEqual(periods, ['6～8月、8～9月']);
  const expected = [6, 7, 8, 9];
  assert.deepEqual(parseInsectDetailSeason(periods).months, expected);
  assert.deepEqual(getInsectSeasonMonths(insect), expected);
  const lite = { _detail: false, type: 'butterfly', emergenceTime: getInsectSeasonText(insect) };
  assert.doesNotMatch(lite.emergenceTime, /10月|飼育/);
  assert.deepEqual(getInsectSeasonMonths(lite), expected);
});
