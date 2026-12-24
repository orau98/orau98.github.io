import test from 'node:test';
import assert from 'node:assert/strict';
import { retainedPlantMetaRoutes } from '../scripts/lib/retainedPlantMetaRoutes.mjs';
test('three exact previously published Potentilla chinensis meta entrances survive only its independent profile', () => {
  const valid = { scientificName: 'Potentilla chinensis', familyName: 'バラ科', profile: { source: '日本の野生植物 第1巻' } };
  const jp = '/plant/' + encodeURIComponent('カワラサイコ') + '/';
  assert.deepEqual(retainedPlantMetaRoutes({'カワラサイコ': valid}), [
    ['meta/plant/カワラサイコ.html', jp],
    ['meta/plant/カワラサイコ(バラ科).html', jp],
    ['en/meta/plant/potentilla-chinensis.html', '/en' + jp],
  ]);
  for (const wrong of [{}, {'カワラサイコ': {...valid, scientificName: 'Potentilla anserina'}}, {'カワラサイコ': {...valid, familyName:'キンポウゲ科'}}, {'カワラサイコ': {...valid, profile: null}}]) {
    assert.deepEqual(retainedPlantMetaRoutes(wrong), []);
  }
});
