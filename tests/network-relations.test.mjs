import test from 'node:test';
import assert from 'node:assert/strict';
import { getRelationStyle, getRelationType, RELATION_FILTERS, RELATION_STYLES, relationMatchesFilter, relationStyleLabel } from '../src/utils/networkRelations.js';

test('関係の種類は、食草と訪花の記録の有無で決まる', () => {
  assert.equal(getRelationType(true, false), 'host');
  assert.equal(getRelationType(false, true), 'flower');
  assert.equal(getRelationType(true, true), 'both');
  assert.equal(getRelationType(false, false), 'unknown');
});

test('両方の関係は「食草を含む」「訪花を含む」にも出て、種類のわからない関係は「すべて」にだけ出る', () => {
  const relations = ['host', 'flower', 'both', 'unknown'];
  const shown = RELATION_FILTERS.map(({ value }) => [value, relations.filter((relation) => relationMatchesFilter(relation, value))]);
  assert.deepEqual(shown, [
    ['all', relations],
    ['host', ['host', 'both']],
    ['flower', ['flower', 'both']],
    ['both', ['both']],
  ]);
});

test('種類のわからない関係にも、線の見た目と名前がある', () => {
  assert.equal(getRelationStyle(undefined), RELATION_STYLES.unknown);
  assert.equal(relationStyleLabel(undefined, false), '関係');
  assert.equal(relationStyleLabel('both', false), '食草＋訪花の関係');
  assert.equal(relationStyleLabel('both', true), 'Host plant + flower visit relationship');
});
