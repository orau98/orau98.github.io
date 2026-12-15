import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCsv } from '../scripts/lib/csvQuality.mjs';

// 典拠や観察条件の異なる同一ペアを残す。表記の正規化やファイル書換えはしない。
const schema = {
  insects: ['insect_id', 'scientific_name'],
  hostplants: ['record_id', 'insect_id', 'plant_name', 'reference'],
  general_notes: ['record_id', 'insect_id', 'note_type', 'content', 'reference'],
  plant_profiles: ['profile_id', 'plant_name', 'source'],
};

const unsafeText = /[\uFFFD\uFEFF\u200B\u202A-\u202E\u2066-\u2069]|[^\P{Cc}\r\n\t]/u;

function validate(bytes, required) {
  const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  const { header, records } = parseCsv(text);
  assert.ok(records.length > 1, 'データ行がありません');
  assert.equal(new Set(header).size, header.length, '列名が重複しています');
  const indexes = required.map(key => {
    assert.ok(header.includes(key), '必須列なし: ' + key);
    return header.indexOf(key);
  });
  const ids = new Set();
  const seen = new Map();
  for (const [i, { fields, ranges }] of records.entries()) {
    const id = i === 0 ? '列名' : fields[indexes[0]]?.trim();
    assert.equal(fields.length, header.length, '列数の不一致: レコード ' + (i + 1));
    for (const [j, [start, end]] of ranges.entries()) {
      const raw = text.slice(start, end);
      if (raw.includes('"') && !/^"(?:[^"]|"")*"$/u.test(raw)) {
        assert.fail('引用符の不整合: ' + id + ' / ' + header[j]);
      }
      if (unsafeText.test(raw)) assert.fail('破損文字または制御文字: ' + id + ' / ' + header[j]);
    }
    if (i === 0) continue;
    indexes.forEach(j => assert.ok(fields[j].trim(), '必須値なし: ' + id + ' / ' + header[j]));
    assert.ok(!ids.has(id), 'ID重複: ' + id);
    ids.add(id);
    const key = JSON.stringify(fields.filter((_, j) => j !== indexes[0]));
    if (seen.has(key)) assert.fail('ID以外が完全一致: ' + seen.get(key) + ' / ' + id);
    seen.set(key, id);
  }
}

for (const [name, required] of Object.entries(schema)) {
  test(name + '.csv のUTF-8・引用符・必須値・ID・全列重複', () => {
    const file = new URL('../normalized_data/' + name + '.csv', import.meta.url);
    validate(readFileSync(file), required);
  });
}

test('出典違い・引用内改行を保持し、文字破損や出典欠落を検出する', () => {
  const base = '\uFEFFrecord_id,insect_id,plant_name,reference\r\n1,x,クリ,"旧""版,\n第2巻"\r\n';
  const check = row => validate(Buffer.from(base + row), schema.hostplants);
  check('2,x,クリ,別の文献');
  assert.throws(() => check('2,x,クリ,"旧""版,\n第2巻"'), /完全一致/u);
  assert.throws(() => check('2,x,クリ,'), /必須値なし/u);
  assert.throws(() => check('2,x,クリ,"未閉鎖'), /引用符/u);
  assert.throws(() => check('2,x,ク\uFFFDリ,別の文献'), /破損文字/u);
  assert.throws(() => check('2,x,クリ,別の\u0000文献'), /制御文字/u);
  assert.throws(() => validate(Buffer.from([0xff]), schema.hostplants), TypeError);
});
