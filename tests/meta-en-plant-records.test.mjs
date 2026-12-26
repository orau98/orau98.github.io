import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlantListItems, buildPlantRecordMap } from '../scripts/lib/meta/en/plantRecords.mjs';
import { createUniqueSlug } from '../scripts/lib/meta/en/siteFiles.mjs';

const plant = (name, scientificName, aliases = [name]) => ({ name, scientificName, aliases });

test('英語ページのファイル名は、使用済みの名前に2から番号を付けて重複を避ける', () => {
  const usedSlugs = new Set();
  assert.deepEqual(
    ['quercus-serrata', 'quercus-serrata', 'quercus-serrata', ''].map((slug) => createUniqueSlug(slug, usedSlugs, 'plant-4')),
    ['quercus-serrata', 'quercus-serrata-2', 'quercus-serrata-3', 'plant-4'],
  );
});

test('植物の英語ページは別名を正規の植物へまとめ、リンクも同じページへ向ける', () => {
  const plantDetails = { クヌギ: plant('クヌギ', 'Quercus acutissima', ['クヌギ', 'ツルバミ']) };
  const { plantRecords, aliasToCanonical } = buildPlantRecordMap(
    { クヌギ: ['テストガ'], 'ナゾノキ(ナゾ科)': ['テストガ'] },
    plantDetails,
    { aliasToCanonical: {} },
  );
  assert.deepEqual([...plantRecords.values()].map(({ canonicalName, href }) => [canonicalName, href]), [
    ['クヌギ', '/en/meta/plant/quercus-acutissima.html'],
    ['ナゾノキ(ナゾ科)', `/en/meta/plant/${encodeURIComponent('ナゾノキ(ナゾ科)')}.html`],
  ]);

  const items = buildPlantListItems(['ツルバミ', '未収録の植物'], plantRecords, plantDetails, aliasToCanonical);
  assert.deepEqual(items.map(({ href, primaryName }) => [href, primaryName]), [
    [`/en/plant/${encodeURIComponent('クヌギ')}/`, 'Quercus acutissima'],
    [null, '未収録の植物'],
  ]);
});

test('公開済みのファイル名を保つ植物は、名前が他の植物と重なったら生成を止める', () => {
  const build = (plantDetails) => buildPlantRecordMap(
    Object.fromEntries(Object.keys(plantDetails).map((name) => [name, []])), plantDetails, {},
  ).plantRecords;
  const omodaka = plant('オモダカ', 'Sagittaria trifolia');
  const kuwai = plant('クワイ', "Sagittaria trifolia 'Caerulea'");

  assert.equal(build({ オモダカ: omodaka, クワイ: kuwai }).get('クワイ').slug, 'sagittaria-trifolia-2');
  assert.throws(
    () => build({ アギナシ: plant('アギナシ', 'Sagittaria trifolia'), オモダカ: omodaka, クワイ: kuwai }),
    /retained plant metadata filename conflicts: クワイ -> sagittaria-trifolia-2/,
  );
});
