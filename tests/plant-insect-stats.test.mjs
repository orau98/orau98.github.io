import assert from 'node:assert/strict';
import test from 'node:test';
import { buildPlantInsectStats } from '../src/utils/plantInsectStats.js';

test('逆引きは同名の別IDを数え、別名・旧データを統合し、基質と未確認の食草を除く', () => {
  const insects = [
    { id: 'a', name: '同名ガ', hostPlants: 'シラカシ；アオダモ' },
    { id: 'b', name: '同名ガ', hostPlants: ['別名'] },
    { id: 'c', name: '別のガ', hostPlants: ['誤った旧記録'], hostPlantsDetailed: [
      { name: '別名（ブナ科）' }, { name: '落ち葉', resourceType: 'substrate' },
    ] },
  ];
  const plants = { シラカシ: { aliasNames: new Set(['別名']) }, 落ち葉: {}, 誤った旧記録: {}, アオダモ: {} };
  const stats = buildPlantInsectStats(insects, plants, { シラカシ: ['同名ガ'] }, { アオダモ: ['別のガ'] });
  assert.deepEqual(stats.countsByPlant, { シラカシ: 3, 落ち葉: 0, 誤った旧記録: 0, アオダモ: 2 });
  assert.deepEqual(new Set(stats.namesByPlant.シラカシ), new Set(['同名ガ', '別のガ']));
});
