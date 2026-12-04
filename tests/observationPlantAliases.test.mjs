import assert from 'node:assert/strict';
import test from 'node:test';
import { observationAliasCandidate, observationAliasScientificName } from '../src/utils/observationPlantAliases.js';

const maple = {
  scientificName: 'Acer palmatum',
  aliases: ['イロハモミジ', 'イロハカエデ', 'タカオカエデ'],
  familyName: 'ムクロジ科',
  familyLatin: 'Sapindaceae',
};

test('verified aliases require the same scientific concept in the local flora', () => {
  const details = { イロハモミジ: maple };
  for (const alias of ['イロハカエデ', 'タカオカエデ']) {
    assert.equal(observationAliasScientificName(alias, details, 'ムクロジ科'), 'Acer palmatum');
    assert.equal(observationAliasScientificName(alias, details, 'Sapindaceae'), 'Acer palmatum');
    assert.equal(observationAliasScientificName(alias, details, 'マメ科'), '');
  }
  const revised = { イロハモミジ: { ...maple, scientificName: 'Acer palmatum var. palmatum' } };
  assert.equal(observationAliasScientificName('イロハカエデ', revised), '');
  assert.equal(observationAliasCandidate('イロハカエデ', revised), '');
  assert.equal(observationAliasScientificName('イロハカエデ', {}), '');
});

test('a separate catalogue entry or competing alias owner takes precedence', () => {
  for (const lookup of [observationAliasCandidate, observationAliasScientificName]) {
    assert.equal(lookup('イロハカエデ', { イロハモミジ: maple, イロハカエデ: {} }), '');
    assert.equal(lookup('イロハカエデ', {
      イロハモミジ: maple, 別種: { aliases: ['イロハカエデ'] },
    }), '');
  }
});

test('other unique aliases are only candidates for independent corroboration', () => {
  const details = { シロヤシオ: { scientificName: 'Rhododendron quinquefolium', aliases: ['ゴヨウツツジ'] } };
  assert.equal(observationAliasCandidate('ゴヨウツツジ', details), 'Rhododendron quinquefolium');
  assert.equal(observationAliasScientificName('ゴヨウツツジ', details), '');
});

test('older aliasNames entries and sets participate in lookup and ambiguity checks', () => {
  const legacy = { scientificName: maple.scientificName, aliasNames: new Set(maple.aliases) };
  const details = { イロハモミジ: legacy };
  assert.equal(observationAliasScientificName('イロハカエデ', details), 'Acer palmatum');
  assert.equal(observationAliasCandidate('タカオカエデ', {
    ...details, 別種: { aliases: new Set(), aliasNames: ['タカオカエデ'] },
  }), '');
});

test('a single alias owner cannot identify an ambiguous name, group, or different taxon', () => {
  const aliases = ['キイチゴ', 'キイチゴ類', 'ナラ', 'カラスノエンドウ', 'ケナシスミレ', 'タイワントリアシ', 'タカノツメ'];
  const details = { 仮の植物: { aliases, scientificName: 'Rubus palmatus' } };
  for (const label of aliases) {
    assert.equal(observationAliasCandidate(label, details), '');
    assert.equal(observationAliasScientificName(label, details), '');
  }
});
