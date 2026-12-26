import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLegacyHostPlantsCsv } from '../src/utils/legacyHostFallback.js';

const HEADER = 'record_id,insect_id,plant_name,plant_family,observation_type,plant_part,life_stage,reference,notes';

test('1種分の食草記録を、引用符の中のカンマと二重の引用符を保って取り出す', () => {
  const csv = [
    HEADER,
    'r1,species-1,クヌギ,ブナ科,野外（国内）,葉,幼虫,"吉富 (2013) 伊豆, p. 53","通称 ""ドングリ"" の木"',
    'r2,species-2,コナラ,ブナ科,,,,,',
    '',
    'r3, species-1 ,コナラ,,,,,,',
  ].join('\r\n');
  assert.deepEqual(parseLegacyHostPlantsCsv(csv, 'species-1'), [
    { name: 'クヌギ', family: 'ブナ科', displayName: 'クヌギ（ブナ科）', observationType: '野外（国内）', plantPart: '葉', lifeStage: '幼虫', reference: '吉富 (2013) 伊豆, p. 53', notes: '通称 "ドングリ" の木', isDetailed: true },
    { name: 'コナラ', family: '', displayName: 'コナラ', observationType: '', plantPart: '', lifeStage: '', reference: '', notes: '', isDetailed: true },
  ]);
});

test('植物名でない値の行は飛ばし、記録が無い種は空の配列にする', () => {
  const csv = `${HEADER}\n${['不明', '1234', '567', '', '12'].map((name, index) => `r${index},species-1,${name},,,,,,`).join('\n')}\n`;
  assert.deepEqual(parseLegacyHostPlantsCsv(csv, 'species-1').map((record) => record.name), ['12']);
  assert.deepEqual(parseLegacyHostPlantsCsv(csv, 'species-2'), []);
});

test('昆虫IDか植物名の列がない本文は、記録なしとは区別して null にする', () => {
  assert.equal(parseLegacyHostPlantsCsv('<!DOCTYPE html>', 'species-1'), null);
  assert.equal(parseLegacyHostPlantsCsv('insect_id,name\nspecies-1,クヌギ', 'species-1'), null);
  assert.equal(parseLegacyHostPlantsCsv('id,plant_name\nspecies-1,クヌギ', 'species-1'), null);
});
