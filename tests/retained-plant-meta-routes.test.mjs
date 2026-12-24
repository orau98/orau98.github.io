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
test('three legacy nominate Carex meta entrances remain the same independent profile, not another variety', () => {
  const valid = {scientificName:'Carex stenantha var. stenantha',familyName:'カヤツリグサ科',profile:{source:'日本の野生植物 第1巻'}};
  const jp='/plant/'+encodeURIComponent('イワスゲ')+'/';
  assert.deepEqual(retainedPlantMetaRoutes({'イワスゲ':valid}),[
    ['meta/plant/イワスゲ.html',jp],
    ['meta/plant/イワスゲ(カヤツリグサ科).html',jp],
    ['en/meta/plant/carex-stenantha-var-stenantha.html','/en'+jp],
  ]);
  for (const wrong of [{},{'イワスゲ':{...valid,scientificName:'Carex stenantha var. taisetsuensis'}},{'イワスゲ':{...valid,familyName:'イネ科'}},{'イワスゲ':{...valid,profile:null}},{'ダイセツイワスゲ':valid}]) assert.deepEqual(retainedPlantMetaRoutes(wrong),[]);
});
