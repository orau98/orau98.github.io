import test from 'node:test';
import assert from 'node:assert/strict';
import { retainedPlantMetaRoutes, retainedPlantCleanRoutes } from '../scripts/lib/retainedPlantMetaRoutes.mjs';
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

test('two independent profiles retain exactly six legacy routes; genuine crop alias retains only its historical three JA entrances',()=>{
 const p={ミサオノキ:{scientificName:'Aidia henryi',familyName:'アカネ科',profile:{}},コメススキ:{scientificName:'Avenella flexuosa',familyName:'イネ科',profile:{}},サツマイモ:{scientificName:'Ipomoea batatas',familyName:'ヒルガオ科',aliases:['カンショ']}};
 const jp=n=>'/plant/'+encodeURIComponent(n)+'/';
 assert.deepEqual(retainedPlantMetaRoutes(p),[
 ['meta/plant/ミサオノキ.html',jp('ミサオノキ')],['meta/plant/ミサオノキ(アカネ科).html',jp('ミサオノキ')],['en/meta/plant/aidia-henryi.html','/en'+jp('ミサオノキ')],
 ['meta/plant/コメススキ.html',jp('コメススキ')],['meta/plant/コメススキ(イネ科).html',jp('コメススキ')],['en/meta/plant/avenella-flexuosa.html','/en'+jp('コメススキ')],
 ['meta/plant/カンショ.html',jp('サツマイモ')],['meta/plant/カンショ(ヒルガオ科).html',jp('サツマイモ')]]);
 assert.deepEqual(retainedPlantCleanRoutes(p,'ja'),[['カンショ',jp('サツマイモ')]]);
 assert.deepEqual(retainedPlantCleanRoutes(p,'en'),[]);
 for(const key of ['ミサオノキ','コメススキ'])for(const change of [{scientificName:'other'},{familyName:'other'},{profile:null}])assert.equal(retainedPlantMetaRoutes({...p,[key]:{...p[key],...change}}).length,5);
 for(const x of [{...p,カンショ:{scientificName:'other'}},{...p,サツマイモ:{...p.サツマイモ,aliases:[]}},{...p,サツマイモ:{...p.サツマイモ,scientificName:'Ipomoea indica'}},{...p,サツマイモ:{...p.サツマイモ,familyName:'other'}}]){
 assert.deepEqual(retainedPlantCleanRoutes(x,'ja'),[]);assert.equal(retainedPlantMetaRoutes(x).length,6);}
});
