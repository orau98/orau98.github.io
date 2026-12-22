import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import Papa from 'papaparse';

const normalized = fs.readFileSync(new URL('../normalized_data/hostplants.csv', import.meta.url), 'utf8');
const publicCopy = fs.readFileSync(new URL('../public/hostplants.csv', import.meta.url), 'utf8');
const parsed = Papa.parse(normalized, { header: true, skipEmptyLines: true });
const rows = new Map(parsed.data.map(row => [row.record_id, row]));
const corrected = (id) => {
  const row = rows.get('hostplant-' + id);
  assert.ok(row, String(id));
  assert.equal(row.reference, '日本原色アブラムシ図鑑');
  return row;
};

test('image-verified aphid host corrections preserve both mirrors and source IDs', () => {
  assert.equal(normalized, publicCopy);
  assert.deepEqual(parsed.errors, []);
  assert.equal(rows.size, parsed.data.length);
  for (const [id, field, expected] of [
    [902175, 'plant_part', '小枝あるいは古枝の先端部'],
    [902176, 'plant_part', '小枝あるいは古枝の先端部'],
    [902241, 'plant_name', 'オヒシバ'],
    [902278, 'plant_name', 'オニタビラコ'],
    [902283, 'plant_part', '茎の上部、花穂など'],
    [902284, 'plant_part', '茎の上部、花穂など'],
    [902338, 'plant_part', '蔓茎および葉裏'],
    [902339, 'plant_name', 'ハマサオトメカズラ'],
    [902339, 'plant_part', '蔓茎および葉裏'],
    [902351, 'plant_name', 'オオニガナ'],
    [902434, 'plant_name', 'メヒシバ'],
    [902451, 'plant_part', '茎の上部あるいは葉の表裏'],
    [902452, 'plant_part', '茎の上部あるいは葉の表裏'],
    [902490, 'plant_part', '茎'],
    [902539, 'plant_part', '葉裏、花'],
    [902578, 'plant_part', '茎の先部'],
    [902669, 'plant_part', '虫こぶ'],
    [902670, 'plant_part', '葉裏'],
    [902680, 'plant_part', '虫こぶ'],
    [902682, 'plant_part', ''],
  ]) assert.equal(corrected(id)[field], expected, String(id));
  for (const id of [902201, 902202, 902203]) {
    assert.equal(corrected(id).plant_family, 'イネ科');
    assert.doesNotMatch(corrected(id).notes, /放生/);
    assert.match(corrected(id).notes, /散在することが多い/);
  }
  for (const id of [902240, 902241, 902242, 902243, 902244]) {
    assert.doesNotMatch(corrected(id).plant_part, /葉/);
  }
  assert.match(corrected(902724).notes, /虫癭/);
  assert.doesNotMatch(corrected(902724).notes, /コロニーは小さい/);
  assert.doesNotMatch(corrected(902725).notes, /コロニーは小さい/);
  assert.doesNotMatch(corrected(902669).notes, /夏寄主植物では葉裏/);
  assert.doesNotMatch(corrected(902680).notes, /アラカシ/);
  assert.doesNotMatch(corrected(902682).notes, /アラカシ/);
});
