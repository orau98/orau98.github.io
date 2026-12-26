import { generateInsectHTML } from '../scripts/lib/meta/ja/insectPage.mjs';
import { buildEnglishInsectPage } from '../scripts/lib/meta/en/insectPage.mjs';
import { SECTION_CONFIGS } from '../scripts/lib/meta/en/sections.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInsectDescriptions,
  buildInsectFaqItems,
  buildInsectKeywordList,
  parseHostPlantNames,
} from '../scripts/lib/meta/ja/insectText.mjs';
import { extractPlantFamilySuffix, normalizePlantName, plantPageKey } from '../scripts/lib/meta/ja/plantNames.mjs';
import { describePlantRelations } from '../scripts/lib/meta/ja/plantRelations.mjs';
import { buildPlantDescriptions, buildPlantFaqItems } from '../scripts/lib/meta/ja/plantText.mjs';

const INSECT = { japaneseName: 'テストガ', scientificName: 'Testa alpha' };
const describeInsect = (fields = {}, hostPlants = ['コナラ', 'クヌギ', 'カシワ'], flowerPlantCount = 0) => buildInsectDescriptions({
  insect: { ...INSECT, ...fields }, familyName: 'ヤガ科', hostPlants, flowerPlantCount,
});

test('植物名の表記ゆれをそろえ、科名の有無で植物ページを分けない', () => {
  assert.equal(normalizePlantName('クルミ科のオニグルミ'), 'オニグルミ(クルミ科)');
  assert.equal(normalizePlantName('クマノミズキ (以上ミズキ科)'), 'クマノミズキ(ミズキ科)');
  assert.equal(normalizePlantName('，コウマゴヤシ'), 'コウマゴヤシ');
  assert.equal(normalizePlantName('ヨモギ（，キク科）'), 'ヨモギ(キク科)');
  for (const name of ['サクラ', 'サクラ(バラ科)', 'サクラ（バラ科）', 'バラ科のサクラ']) {
    assert.equal(plantPageKey(name), 'サクラ');
  }
  assert.equal(extractPlantFamilySuffix('サクラ（バラ科）'), 'バラ科');
  assert.equal(extractPlantFamilySuffix('サクラ'), '');
});

test('食草欄の文字列から、植物名でない断片と重複を除く', () => {
  assert.deepEqual(parseHostPlantNames('コナラ; クヌギにつく。; コナラ、不明'), ['コナラ', 'クヌギ']);
  assert.deepEqual(parseHostPlantNames('クマノミズキ (以上ミズキ科); ヤマボウシ(ミズキ科)'), ['クマノミズキ', 'ヤマボウシ(ミズキ科)']);
  assert.deepEqual(parseHostPlantNames('農業害虫であり; 1978; (1758); 害虫'), []);
  assert.deepEqual(parseHostPlantNames(''), []);
});

test('種の説明文は食草を3つまで挙げ、読み取れた出現時期だけを添える', () => {
  assert.equal(describeInsect().description, 'テストガ（ヤガ科）の食草・寄主植物の記録はコナラ、クヌギ、カシワ3項目。寄主植物・生態の詳細情報。');
  assert.equal(
    describeInsect({ emergenceTime: '成虫は6月に出現。' }, ['コナラ', 'クヌギ', 'カシワ', 'アベマキ'], 2).description,
    'テストガ（ヤガ科）の食草・寄主植物の記録はコナラ、クヌギ、カシワなど4項目。成虫は6月に出現。寄主植物・生態の詳細情報。成虫の訪花記録を2項目掲載（食草とは別集計）。',
  );
  for (const emergenceTime of ['不明', '山地に多い', '5月から8月にかけて多数見られる']) {
    assert.doesNotMatch(describeInsect({ emergenceTime }).description, /成虫は/);
  }
});

test('種の説明文は備考の最初の1文を使い、引用符とタグを残さない', () => {
  const { description, ogDescription } = describeInsect({ remarks: '<b>クヌギ林</b>に"多い"。山地にも生息する。' });
  assert.equal(description, 'テストガ（ヤガ科）の食草・寄主植物の記録はコナラ、クヌギ、カシワ3項目。クヌギ林に多い。寄主植物・生態の詳細情報。');
  assert.equal(ogDescription, 'テストガ（ヤガ科）の食草はコナラ、クヌギ、カシワ。寄主植物・生態の詳細情報。');

  const long = describeInsect({ remarks: 'あ'.repeat(300) }, []);
  assert.equal(long.description.length, 160);
  assert.ok(long.description.startsWith('テストガ（ヤガ科）はTesta alpha。あ'));
  assert.ok(long.description.endsWith('あ食草・寄主植物・生態についての情報。'));
  assert.equal(long.ogDescription, long.description);
});

test('検索語は種名・別名・属名・食草を重複なく並べ、質問は食草のある種にだけ付ける', () => {
  const keywords = buildInsectKeywordList({
    insect: { ...INSECT, alternativeNames: 'キュウテストガ、テストガ' }, familyName: 'ヤガ科', typeLabel: '蛾', hostPlants: ['コナラ', '害虫'],
  });
  assert.deepEqual(keywords.slice(0, 6), ['テストガ', 'キュウテストガ', 'Testa alpha', 'Testa', 'ヤガ科', '蛾']);
  assert.equal(keywords.at(-1), 'コナラ');

  assert.deepEqual(buildInsectFaqItems({ name: 'テストガ', hostPlants: [], hasCitations: true }), []);
  const [first] = buildInsectFaqItems({ name: 'テストガ', hostPlants: ['A', 'B', 'C', 'D', 'E', 'F'], hasCitations: true });
  assert.equal(first.answer, 'テストガの食草・寄主植物として、このページではA、B、C、D、Eなど6項目を掲載しています。');
});

const relate = (insects) => {
  const relatedInsects = insects.map(([id, type, family, record = {}]) => ({
    id, type, family, japaneseName: `種${id}`, scientificName: '', hostPlantsDetailed: [{ name: 'サクラ', displayName: 'サクラ(バラ科)', ...record }],
  }));
  return { relatedInsects, relations: describePlantRelations({ plantName: 'サクラ', relatedInsects, plantDetail: {} }) };
};

test('植物ページの昆虫は種別の順に分け、アブラムシだけは科名で見分ける', () => {
  const { relations } = relate([
    ['1', 'leafbeetle', 'ハムシ科'],
    ['2', 'moth', 'アブラムシ科'],
    ['3', 'butterfly', 'タテハチョウ科', { isFlowerVisit: true, lifeStage: '成虫' }],
    ['4', 'moth', 'ヤガ科'],
  ]);
  assert.deepEqual(relations.insectGroups.map(({ label, insects }) => [label, insects.map(({ id }) => id)]), [
    ['蛾', ['4']], ['蝶', ['3']], ['ハムシ', ['1']], ['アブラムシ', ['2']],
  ]);
  assert.equal(relations.relationSummary, '食草・寄主記録3種、成虫の訪花記録1種');
  assert.equal(relations.relationLabel({ id: '3' }), '成虫の訪花');
});

test('植物ページの質問は、関連昆虫が5種以上のときだけ付ける', () => {
  const insects = ['1', '2', '3', '4', '5'].map((id) => [id, id === '5' ? 'butterfly' : 'moth', '']);
  const fields = { name: 'サクラ', hasCitations: false };
  assert.deepEqual(buildPlantFaqItems({ ...fields, ...relate(insects.slice(0, 4)) }), []);
  const items = buildPlantFaqItems({ ...fields, ...relate(insects) });
  assert.equal(items.length, 3);
  assert.equal(items[0].answer, '昆虫植物図鑑の整理済みデータでは、サクラの利用記録がある昆虫を5種掲載しています。食草・寄主記録5種、成虫の訪花記録0種。分類群の内訳は蛾4種、蝶1種です。');
});

test('植物の説明文は、昆虫の記録が無ければ植物相調査かプロフィールの文章にする', () => {
  const fields = { name: 'サクラ', profile: null, plantDetail: {}, plantFamily: 'バラ科', floraOnly: false };
  assert.equal(
    buildPlantDescriptions({ ...fields, ...relate([['1', 'moth', '']]) }).description,
    'サクラの利用記録がある昆虫は1種。食草・寄主記録1種、成虫の訪花記録0種。種1などサクラにつく幼虫・成虫の種類と生態情報。',
  );
  const flora = buildPlantDescriptions({ ...fields, ...relate([]), floraOnly: true });
  assert.equal(flora.description, 'サクラの植物相調査の記録。調査地・採集日または調査年と出典を掲載しています。');
  assert.equal(flora.ogDescription, flora.description);
  const profile = buildPlantDescriptions({ ...fields, ...relate([]), profile: { habit: '落葉高木', distribution: '本州', source: '日本の野生植物' } });
  assert.equal(profile.description, 'サクラの植物プロフィール。 サクラ（バラ科）の分布を『日本の野生植物』に基づいて掲載。');
});


test('stage-unknown visits are described without an unsupported adult claim in Japanese metadata', () => {
  const fields = { insect: INSECT, familyName: 'ヤガ科', hostPlants: ['コナラ'], flowerPlantCount: 1, unknownFlowerStage: true };
  const desc = buildInsectDescriptions(fields).description;
  assert.match(desc, /訪花記録を1項目掲載/);
  assert.doesNotMatch(desc, /成虫の訪花/);
  const faq = buildInsectFaqItems({name:'テストガ',hostPlants:['コナラ'],hasCitations:true,unknownFlowerStage:true});
  assert.doesNotMatch(faq[1].answer, /成虫の訪花/);
  const mixed = relate([
    ['1','leafbeetle','ハムシ科',{observationType:'訪花',plantPart:'花',lifeStage:''}],
    ['2','moth','ヤガ科',{observationType:'訪花',plantPart:'花',lifeStage:'成虫'}],
    ['3','moth','ヤガ科'],['4','moth','ヤガ科'],['5','moth','ヤガ科'],
  ]);
  assert.equal(mixed.relations.relationSummary,'食草・寄主記録3種、訪花記録2種');
  assert.equal(mixed.relations.relationLabel({id:'1'}),'訪花');
  assert.equal(mixed.relations.relationLabel({id:'2'}),'成虫の訪花');
  const plantFaq=buildPlantFaqItems({name:'サクラ',hasCitations:true,...mixed});
  assert.doesNotMatch(plantFaq[1].answer,/成虫の訪花/);
  const otherPlant={id:'other',type:'moth',japaneseName:'別種',hostPlantsDetailed:[
    {name:'サクラ',displayName:'サクラ(バラ科)',observationType:'訪花',lifeStage:'成虫',plantPart:'花'},
    {name:'ウツギ',displayName:'ウツギ',observationType:'訪花',lifeStage:'',plantPart:'花'},
  ]};
  const relation=describePlantRelations({plantName:'サクラ',relatedInsects:[otherPlant],plantDetail:{}});
  assert.equal(relation.relationLabel(otherPlant),'成虫の訪花');
  assert.equal(relation.unknownFlowerStage,undefined);
});


test('actual Japanese and English profile markup retains literal plant group and does not infer adult stage', () => {
  const make = lifeStage => ({ ...INSECT, id:'fixture-stage', name:INSECT.japaneseName, family:'ヤガ科', type:'moth',
    hostPlantsDetailed:[{name:'ウツギ類',observationType:'訪花',plantPart:'花',lifeStage,reference:'図鑑'}] });
  const en = insect => buildEnglishInsectPage({insect,section:SECTION_CONFIGS.find(x=>x.type==='moth'),
    plantRecords:new Map(),plantDetails:{},aliasToCanonical:new Map()});
  const unknown=make('');
  const neutralJa=generateInsectHTML(unknown,'moth'), neutralEn=en(unknown);
  assert.match(neutralJa, /<section class="flower-visits">\s*<h3>訪花記録（1項目）<\/h3>/u);
  assert.match(neutralEn, /<section class="flower-visits">\s*<h3>Flower visits \(1 plant entries\)<\/h3>/u);
  assert.doesNotMatch(neutralJa,/成虫の訪花/);assert.doesNotMatch(neutralEn,/Adult flower visits/);
  assert.match(neutralJa,/<li>ウツギ類<\/li>/u);assert.match(neutralEn,/<li>ウツギ類 /u);
  assert.match(generateInsectHTML(make('成虫'),'moth'),/<h3>成虫の訪花記録（1項目）<\/h3>/u);
  assert.match(en(make('成虫')),/<h3>Adult flower visits \(1 plant entries\)<\/h3>/u);
});
