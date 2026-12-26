import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { createPageRichness } from '../scripts/lib/sitemapRichness.mjs';

const withCsv = (files, check) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sitemap-richness-'));
  try {
    for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), text);
    check(createPageRichness(dir));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

test('食草5件以上か生態情報のある昆虫、5種以上の昆虫が使う植物を「豊富」とする', () => {
  const hostRows = [
    ...['ブナ', 'コナラ', 'クリ', 'ブナ', 'ケヤキ'].map((plant) => ['moth-many', plant]),
    ...['a', 'b', 'c', 'moth-few'].map((id) => [id, 'ブナ']),
    ...['a', 'b', 'c', 'moth-few'].map((id) => [id, 'クヌギ']),
    ...['a', 'a', 'a', 'a', 'a'].map((id) => [id, 'クリ']),
  ].map(([id, plant], index) => `${index},${id},${plant}`);
  withCsv({
    // BOM・CRLF・空行があっても数え方は変わらない
    'hostplants.csv': `\ufeffrecord_id,insect_id,plant_name\r\n${hostRows.join('\r\n\r\n')}\r\n`,
    'general_notes.csv': 'record_id,insect_id,note_type\n1,moth-noted,生態情報\n2,moth-few,備考\n',
  }, ({ isRichInsectPage, isRichPlantPage, counts }) => {
    assert.equal(isRichInsectPage('moth-many'), true);
    assert.equal(isRichInsectPage('moth-noted'), true);
    assert.equal(isRichInsectPage('moth-few'), false);
    assert.equal(isRichPlantPage('ブナ.html'), true);
    assert.equal(isRichPlantPage('ブナ(ブナ科).html'), true);
    assert.equal(isRichPlantPage('クヌギ.html'), false, '4種ではまだ「豊富」にしない');
    assert.equal(isRichPlantPage('クリ.html'), false, '同じ昆虫の記録が何件あっても1種と数える');
    assert.deepEqual(counts, { hostplantInsects: 5, ecoNoteInsects: 1, plants: 5 });
  });
});

test('CSV が無いときは警告し、どのページも「豊富」にしない', (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  withCsv({}, ({ isRichInsectPage, isRichPlantPage }) => {
    assert.equal(isRichInsectPage('moth-many'), false);
    assert.equal(isRichPlantPage('ブナ.html'), false);
  });
  assert.equal(warn.mock.callCount(), 2);
});
