import test from 'node:test';
import assert from 'node:assert/strict';
import { plantImageNameMatchesBase as matches } from '../src/utils/filename.js';

test('a genus token in a scientific alias cannot capture another species’ photo', () => {
  for (const image of ['Spiraea_thunbergii_葉表', 'Spiraea＿thunbergii＿葉表', 'Spiraea_thunbergii']) {
    assert.equal(matches(image, 'Spiraea'), false, image);
    assert.equal(matches(image, 'Spiraea_nipponica'), false, image);
  }
  assert.equal(matches('Spiraea_thunbergii_葉表', 'Spiraea_thunbergii'), true);
  assert.equal(matches('Spiraea_葉表', 'Spiraea'), true);
});

test('the binomial still admits an explicitly named subspecies, but no similar species', () => {
  const image = 'Adenophora_triphylla_subsp_aperticampanulata_花';
  assert.equal(matches(image, 'Adenophora_triphylla'), true);
  assert.equal(matches(image, 'Adenophora_triphylla_subsp_aperticampanulata'), true);
  assert.equal(matches(image, 'Adenophora_triphyll'), false);
  assert.equal(matches(image, 'Adenophora'), false);
});

test('the same filename rules cover Japanese image names, arbitrary suffixes and bare stems', () => {
  for (const image of ['ユキヤナギ', 'ユキヤナギ葉表', 'ユキヤナギ＿葉表', 'ユキヤナギ_紅葉', 'ユキヤナギ_花_1']) {
    assert.equal(matches(image, 'ユキヤナギ'), true, image);
  }
  assert.equal(matches('ユキヤナギモドキ_花', 'ユキヤナギ'), false);
  assert.equal(matches('ユキヤナギ', ''), false);
  assert.equal(matches('', 'ユキヤナギ'), false);
});
