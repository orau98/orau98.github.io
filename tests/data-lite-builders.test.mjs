import { formatFloraOccurrence } from '../src/utils/floraOccurrences.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeHostRecord } from '../src/utils/hostRecord.js';
import { mergePlantEntries } from '../src/utils/plantListMerge.js';

import {
  buildFlowerVisitPlantDataset,
  buildHostPlantDataset,
  collectPlantPageNames,
  isIndexablePlantProfile,
  isNonPlantResourceName,
  isSuspiciousPlantName,
  isValidPlantName,
} from '../scripts/lib/dataLiteBuilders.mjs';

test('collectPlantPageNames includes audited profile-only plants for static pages', () => {
  assert.deepEqual(
    collectPlantPageNames(
      { クスノキ: ['アオスジアゲハ'] },
      {
        クスノキ: { profile: { distribution: '本州・四国・九州' } },
        グスクカンアオイ: { profile: { distinguishingFeatures: '花柱と雄蕊の数で区別する。' } },
        基本情報のみ: { profile: { distribution: '本州に分布する' } },
        空プロフィール: { profile: { distribution: '' } },
      },
    ),
    ['グスクカンアオイ', 'クスノキ'],
  );
});

test('isIndexablePlantProfile requires a complete, twice-reviewed and OCR-clean profile', () => {
  const profile = {
    source: '日本の野生植物 第2巻',
    page: '97',
    printedPage: '193',
    habit: '多年草',
    height: '10～20cm',
    flowerPeriod: '6～8月',
    distribution: '北海道・本州に分布する',
    habitat: '山地の湿った林内に生える',
    similarTaxa: '近縁種A',
    distinguishingFeatures: '近縁種Aより葉が広く、花弁の先が浅く切れ込む。',
    extractionMethod: '識別欄は原PDF画像目視確認＋手動要約；本文欄は原PDF画像目視確認＋手動修正',
  };
  const detail = { scientificName: 'Planta exemplaris', family: '例科' };

  assert.equal(isIndexablePlantProfile(profile, detail), true);

  for (const field of [
    'habit',
    'height',
    'flowerPeriod',
    'distribution',
    'habitat',
    'similarTaxa',
    'distinguishingFeatures',
    'source',
    'page',
    'printedPage',
  ]) {
    assert.equal(
      isIndexablePlantProfile({ ...profile, [field]: '' }, detail),
      false,
      `${field} is required`,
    );
  }

  assert.equal(
    isIndexablePlantProfile({
      ...profile,
      extractionMethod: '識別欄は原PDF画像目視確認＋手動要約',
    }, detail),
    false,
  );
  assert.equal(
    isIndexablePlantProfile({ ...profile, flowerPeriod: '6一8月' }, detail),
    false,
  );
  assert.equal(
    isIndexablePlantProfile({ ...profile, distribution: '本州（岩手県以）' }, detail),
    false,
  );
  assert.equal(isIndexablePlantProfile(profile, { family: '例科' }), false);
  assert.equal(isIndexablePlantProfile(profile, { scientificName: 'Planta exemplaris' }), false);
});

test('buildHostPlantDataset canonicalizes aliases and excludes flower visits from host plants', () => {
  const ylistLite = {
    aliasToCanonical: {
      ヤナギ類: 'ヤナギ',
    },
    plants: {
      ヤナギ: {
        familyJp: 'ヤナギ科',
        familyEn: 'Salicaceae',
        orderJp: 'キントラノオ目',
        orderEn: 'Malpighiales',
        scientificName: 'Salix',
        aliases: ['ヤナギ類'],
      },
    },
  };

  const insects = [
    {
      name: 'ガA',
      hostPlantsDetailed: [
        { name: 'ヤナギ類', family: 'ヤナギ科', lifeStage: '幼虫', plantPart: '葉' },
      ],
    },
    {
      name: 'チョウB',
      hostPlantsDetailed: [
        { name: 'ヤナギ類', family: 'ヤナギ科', lifeStage: '成虫', plantPart: '花' },
      ],
    },
  ];

  const { hostPlantsMap, plantDetails } = buildHostPlantDataset(insects, ylistLite);

  assert.deepEqual(hostPlantsMap, {
    ヤナギ: ['ガA'],
  });
  assert.equal(plantDetails.ヤナギ.family, 'ヤナギ科');
  assert.equal(plantDetails.ヤナギ.scientificName, 'Salix');
  assert.ok(plantDetails.ヤナギ.aliases.includes('ヤナギ類'));
});

test('buildHostPlantDataset keeps host records separate from YList aliases when families conflict', () => {
  const ylistLite = {
    aliasToCanonical: {
      タカノツメ: 'オノマンネングサ',
    },
    plants: {
      オノマンネングサ: {
        familyJp: 'ベンケイソウ科',
        familyEn: 'Crassulaceae',
        orderJp: 'ユキノシタ目',
        orderEn: 'Saxifragales',
        scientificName: 'Sedum lineare',
        aliases: ['タカノツメ'],
      },
    },
  };

  const insects = [
    {
      name: 'ホソトラカミキリ',
      hostPlantsDetailed: [
        { name: 'タカノツメ', family: 'ウコギ科', lifeStage: '幼虫', plantPart: '葉' },
      ],
    },
  ];

  const { hostPlantsMap, plantDetails } = buildHostPlantDataset(insects, ylistLite);

  assert.deepEqual(hostPlantsMap, {
    タカノツメ: ['ホソトラカミキリ'],
  });
  assert.equal(hostPlantsMap.オノマンネングサ, undefined);
  assert.equal(plantDetails.タカノツメ.family, 'ウコギ科');
  assert.equal(plantDetails.タカノツメ.scientificName, '');
});

test('タカノツメの寄主関係はウコギ科の樹木、マンネングサ、トウガラシを混同しない', () => {
  const ylist = {
    aliasToCanonical: { タカノツメ: 'オノマンネングサ' },
    plants: {
      オノマンネングサ: { scientificName: 'Sedum lineare', familyJp: 'ベンケイソウ科', aliases: ['マンネングサ', 'タカノツメ'] },
    },
  };
  const byFamily = [
    ['ウコギ科', 'タカノツメ'],
    ['ベンケイソウ科', 'オノマンネングサ'],
    ['ナス科', 'トウガラシ'],
  ];
  const insects = byFamily.map(([family]) => ({
    name: family + 'で記録された昆虫',
    hostPlantsDetailed: [{ name: 'タカノツメ', family, lifeStage: '幼虫', plantPart: '葉' }],
  }));
  const { hostPlantsMap, plantDetails, aliasToCanonical } = buildHostPlantDataset(insects, ylist);
  for (const [family, name] of byFamily) {
    assert.deepEqual(hostPlantsMap[name], [family + 'で記録された昆虫']);
    assert.equal(plantDetails[name].family, family);
  }
  assert.ok(!plantDetails.オノマンネングサ.aliases.includes('タカノツメ'));
  assert.ok(!plantDetails.トウガラシ.aliases.includes('タカノツメ'));
  assert.notEqual(aliasToCanonical.タカノツメ, 'オノマンネングサ');
  assert.deepEqual(mergePlantEntries({ hostPlants: hostPlantsMap, plantDetails }), hostPlantsMap);
});

test('buildFlowerVisitPlantDataset canonicalizes aliases and sorts insect names', () => {
  const insects = [
    {
      name: 'チョウB',
      hostPlantsDetailed: [
        { name: 'ヤナギ類', lifeStage: '成虫', plantPart: '花' },
      ],
    },
    {
      name: 'ガA',
      hostPlantsDetailed: [
        { name: 'ヤナギ', lifeStage: '成虫', plantPart: '花' },
      ],
    },
  ];

  const flowerVisitPlants = buildFlowerVisitPlantDataset(insects, {
    aliasToCanonical: { ヤナギ類: 'ヤナギ' },
  });

  assert.deepEqual(flowerVisitPlants, {
    ヤナギ: ['ガA', 'チョウB'],
  });
});

test('plant indexes exclude non-plant larval resources', () => {
  const antNest = normalizeHostRecord({
    plant_name: 'ヤマアリ類の巣材の一部', life_stage: '幼虫', reference: 'ハムシハンドブック',
  });
  assert.equal(antNest.resourceType, 'substrate');
  assert.equal(antNest.name, 'ヤマアリ類の巣材の一部');
  assert.equal(isValidPlantName(antNest.name), false);
  const foods = ['魚粉', '羽毛', '動物の毛皮', '毛織物', 'シリアル食品', '食用の豆類']
    .map((name) => normalizeHostRecord({ plant_name: name, life_stage: '幼虫' }));
  for (const food of foods) {
    assert.equal(food.resourceType, 'substrate');
    assert.equal(isValidPlantName(food.name), false);
  }
  const insects = [
    {
      name: 'ガA',
      hostPlantsDetailed: [
        antNest,
        ...foods,
        { name: 'コナラ', family: 'ブナ科', lifeStage: '幼虫', plantPart: '葉', resourceType: 'plant' },
        { name: '枯れ葉', lifeStage: '幼虫', plantPart: '葉', resourceType: 'substrate' },
        { name: 'カワラタケ', family: 'サルノコシカケ科', lifeStage: '幼虫', plantPart: '葉' },
      ],
    },
    {
      name: 'ガB',
      hostPlantsDetailed: [
        { name: '枯れ葉', lifeStage: '成虫', plantPart: '花', resourceType: 'substrate' },
      ],
    },
  ];

  const { hostPlantsMap, plantDetails } = buildHostPlantDataset(insects);
  const flowerVisitPlants = buildFlowerVisitPlantDataset(insects);

  assert.deepEqual(hostPlantsMap, { コナラ: ['ガA'] });
  assert.equal(plantDetails.枯れ葉, undefined);
  assert.equal(plantDetails.カワラタケ, undefined);
  assert.deepEqual(flowerVisitPlants, {});
  assert.equal(isNonPlantResourceName('枯葉'), true);
  assert.equal(isNonPlantResourceName('カワラタケ'), true);
});

test('食草・枯れ葉・訪花の逆引きごとに別名を統合し、昆虫名を重複なく和名順に並べる', () => {
  const ylist = { aliasToCanonical: { ヤナギ類: 'ヤナギ' } };
  const leaf = { name: 'ヤナギ類', lifeStage: '幼虫', plantPart: '葉' };
  const dead = { name: 'ヤナギ', lifeStage: '幼虫', plantPart: '枯れ葉' };
  const flower = { name: 'ヤナギ類', lifeStage: '成虫', plantPart: '花' };
  const insects = [
    { name: 'ルリガ', hostPlantsDetailed: [leaf, dead, flower, { ...leaf, name: 'ヤナギ' }] },
    { name: 'アオガ', hostPlantsDetailed: [leaf, flower] },
    { name: 'キガ', hostPlantsDetailed: [dead] },
    { name: 'シロガ', hostPlantsDetailed: [flower] },
    { japaneseName: 'ルリガ', hostPlantsDetailed: [leaf, dead, { ...flower, name: 'ヤナギ' }] },
  ];

  const { hostPlantsMap, deadLeafPlants } = buildHostPlantDataset(insects, ylist);
  assert.deepEqual(hostPlantsMap, { ヤナギ: ['アオガ', 'ルリガ'] });
  assert.deepEqual(deadLeafPlants, { ヤナギ: ['キガ', 'ルリガ'] });
  assert.deepEqual(buildFlowerVisitPlantDataset(insects, ylist), { ヤナギ: ['アオガ', 'シロガ', 'ルリガ'] });
});

test('特定できた植物の枯れ葉は食草と独立した植物逆引きへ残す', () => {
  const part = (plant_name, plant_part) => normalizeHostRecord({ plant_name, plant_part, life_stage: '幼虫' });
  const { hostPlantsMap, deadLeafPlants, plantDetails } = buildHostPlantDataset([
    { name: 'ルリカミキリ', hostPlantsDetailed: [part('ピラカンサ類', '枝')] },
    { name: 'ヒロバミツボシキバガ', hostPlantsDetailed: [
      part('ピラカンサ類', '枯れ葉'), part('アダン', '落ち葉'),
      ...['不明', '広葉樹', '枯れ葉', '枯葉', '落葉', '巣材'].map(name => part(name, '枯れ葉')),
    ] },
  ]);
  assert.deepEqual(hostPlantsMap, { ピラカンサ類: ['ルリカミキリ'] });
  assert.deepEqual(deadLeafPlants, { ピラカンサ類: ['ヒロバミツボシキバガ'], アダン: ['ヒロバミツボシキバガ'] });
  assert.deepEqual(Object.keys(plantDetails).sort(), ['アダン', 'ピラカンサ類']);
});

test('buildHostPlantDataset adds plant profiles even without linked insects', () => {
  const { hostPlantsMap, plantDetails } = buildHostPlantDataset([], {}, [
    {
      plant_name: 'クスノキ',
      scientific_name: 'Cinnamomum camphora',
      family: 'クスノキ科',
      family_latin: 'LAURACEAE',
      genus_scientific: 'Cinnamomum',
      habit: '常緑高木',
      flower_period: '5-6月',
      distribution: '本州・四国・九州・琉球に見られる',
      similar_taxa: 'ヤブニッケイ',
      distinguishing_features: 'ヤブニッケイと比べ、葉裏は灰白色である。',
      printed_page: '138',
      source: '日本の野生植物 第1巻',
      page: '70',
    },
  ]);

  assert.deepEqual(hostPlantsMap, {});
  assert.equal(plantDetails.クスノキ.family, 'クスノキ科');
  assert.equal(plantDetails.クスノキ.scientificName, 'Cinnamomum camphora');
  assert.equal(plantDetails.クスノキ.profile.habit, '常緑高木');
  assert.equal(plantDetails.クスノキ.profile.page, '70');
  assert.equal(plantDetails.クスノキ.profile.printedPage, '138');
  assert.equal(plantDetails.クスノキ.profile.similarTaxa, 'ヤブニッケイ');
  assert.equal(
    plantDetails.クスノキ.profile.distinguishingFeatures,
    'ヤブニッケイと比べ、葉裏は灰白色である。',
  );
});

test('buildHostPlantDataset keeps an identification-only audited profile', () => {
  const { plantDetails } = buildHostPlantDataset([], {}, [
    {
      plant_name: 'シラネニンジン',
      distinguishing_features: 'ミヤマウイキョウと比べ、葉は3出せず2-3回羽状複葉になる。',
      similar_taxa: 'ミヤマウイキョウ',
      source: '日本の野生植物 第2巻',
      page: '307',
      printed_page: '612',
    },
  ]);

  assert.equal(
    plantDetails.シラネニンジン.profile.distinguishingFeatures,
    'ミヤマウイキョウと比べ、葉は3出せず2-3回羽状複葉になる。',
  );
  assert.equal(plantDetails.シラネニンジン.profile.printedPage, '612');
});

test('buildHostPlantDataset preserves every profile after YList alias canonicalization', () => {
  const ylistLite = {
    aliasToCanonical: {
      ミヤマキハダ: 'キハダ',
    },
    plants: {
      キハダ: {
        familyJp: 'ミカン科',
        familyEn: 'Rutaceae',
        orderJp: 'ムクロジ目',
        orderEn: 'Sapindales',
        scientificName: 'Phellodendron amurense var. amurense',
        aliases: ['ミヤマキハダ'],
      },
    },
  };
  const profiles = [
    {
      plant_name: 'ミヤマキハダ',
      similar_taxa: 'オオバキハダ',
      distinguishing_features: 'オオバキハダに似るが、樹皮が厚く、小葉基部は広いくさび形である。',
      printed_page: '112',
      source: '日本の野生植物 第2巻',
      page: '57',
      extraction_method: '識別欄は原PDF画像目視確認＋手動要約',
    },
    {
      plant_name: 'キハダ',
      scientific_name: 'Phellodendron amurense',
      family: 'ミカン科',
      family_latin: 'RUTACEAE',
      genus_jp: 'キハダ属',
      genus_scientific: 'Phellodendron',
      habit: '落葉高木',
      height: '10～15m',
      distribution: '北海道・本州・四国・九州に分布する',
      habitat: '山地の林内に生える',
      source: '日本の野生植物 第2巻',
      page: '57',
      extraction_method: 'macOS Vision OCR + rule parser',
    },
    {
      plant_name: 'クスノキ',
      scientific_name: 'Cinnamomum camphora',
      family: 'クスノキ科',
      family_latin: 'LAURACEAE',
      genus_scientific: 'Cinnamomum',
      habit: '常緑高木',
      source: '日本の野生植物 第1巻',
      page: '70',
    },
  ];

  const forward = buildHostPlantDataset([], ylistLite, profiles).plantDetails;
  const reversed = buildHostPlantDataset([], ylistLite, profiles.toReversed()).plantDetails;

  assert.deepEqual(reversed, forward, 'profile output must not depend on CSV row order');

  const kihada = forward.キハダ;
  assert.equal(kihada.profile.habit, '落葉高木', 'the exact canonical-name profile must be primary');
  assert.equal(kihada.profile.height, '10～15m');
  assert.equal(kihada.profile.distinguishingFeatures, '', 'the primary profile must not absorb alias facts');
  assert.equal(kihada.additionalProfiles.length, 1);
  assert.equal(kihada.additionalProfiles[0].sourcePlantName, 'ミヤマキハダ');
  assert.equal(
    kihada.additionalProfiles[0].distinguishingFeatures,
    'オオバキハダに似るが、樹皮が厚く、小葉基部は広いくさび形である。',
  );
  assert.equal(kihada.additionalProfiles[0].habit, '', 'the alias profile must not absorb canonical facts');
  assert.equal(kihada.additionalProfiles[0].distribution, '');
  assert.equal(kihada.additionalProfiles[0].printedPage, '112');

  assert.equal(
    Object.hasOwn(forward.クスノキ, 'additionalProfiles'),
    false,
    'singleton profiles must keep the compact legacy shape',
  );
  const retainedProfileCount = Object.values(forward).reduce(
    (count, detail) => count + (detail.profile ? 1 : 0) + (detail.additionalProfiles?.length || 0),
    0,
  );
  assert.equal(retainedProfileCount, profiles.length, 'canonicalization must not discard a fact-bearing profile');
});

test('buildHostPlantDataset keeps the richest profile for duplicate plant names', () => {
  const { plantDetails } = buildHostPlantDataset([], {}, [
    {
      plant_name: 'クスノキ',
      scientific_name: 'Cinnamomum camphora',
      family: 'クスノキ科',
      family_latin: 'LAURACEAE',
      genus_scientific: 'Cinnamomum',
      habit: '常緑高木',
      source: '日本の野生植物 第1巻',
      page: '36',
    },
    {
      plant_name: 'クスノキ',
      scientific_name: 'Cinnamomum campbora',
      family: 'ハスノハギリ科',
      family_latin: 'HERNANDIACEAE',
      genus_scientific: 'Cinnamomum',
      source: '日本の野生植物 第1巻',
      page: '335',
    },
  ]);

  assert.equal(plantDetails.クスノキ.family, 'クスノキ科');
  assert.equal(plantDetails.クスノキ.scientificName, 'Cinnamomum camphora');
  assert.equal(plantDetails.クスノキ.profile.habit, '常緑高木');
  assert.equal(plantDetails.クスノキ.profile.page, '36');
});

test('buildHostPlantDataset ignores taxonomy-only plant profile fragments', () => {
  const { plantDetails } = buildHostPlantDataset([], {}, [
    {
      plant_name: 'クスノキ',
      scientific_name: 'Cinnamomum campbora',
      family: 'ハスノハギリ科',
      family_latin: 'HERNANDIACEAE',
      genus_scientific: 'Cinnamomum',
      source: '日本の野生植物 第1巻',
      page: '335',
    },
  ]);

  assert.equal(plantDetails.クスノキ, undefined);
});

test('buildHostPlantDataset prefers YList taxonomy over OCR profile taxonomy', () => {
  const { plantDetails } = buildHostPlantDataset([], {
    plants: {
      クスノキ: {
        familyJp: 'クスノキ科',
        familyEn: 'Lauraceae',
        orderJp: 'クスノキ目',
        orderEn: 'LAURALES',
        scientificName: 'Cinnamomum camphora',
        aliases: [],
      },
    },
  }, [
    {
      plant_name: 'クスノキ',
      scientific_name: 'Cinnamomum campbora',
      family: 'ハスノハギリ科',
      family_latin: 'HERNANDIACEAE',
      genus_scientific: 'Cinnamomum',
      habit: '常緑高木',
      source: '日本の野生植物 第1巻',
      page: '335',
    },
  ]);

  assert.equal(plantDetails.クスノキ.family, 'クスノキ科');
  assert.equal(plantDetails.クスノキ.familyLatin, 'Lauraceae');
  assert.equal(plantDetails.クスノキ.scientificName, 'Cinnamomum camphora');
  assert.equal(plantDetails.クスノキ.profile.habit, '常緑高木');
});

test('buildHostPlantDataset keeps homonymous plant profiles separate from YList aliases', () => {
  const { plantDetails } = buildHostPlantDataset([], {
    aliasToCanonical: {
      タチガシワ: 'カシワ',
    },
    plants: {
      カシワ: {
        familyJp: 'ブナ科',
        familyEn: 'Fagaceae',
        orderJp: 'ブナ目',
        orderEn: 'FAGALES',
        scientificName: 'Quercus dentata',
        aliases: ['タチガシワ'],
      },
    },
  }, [
    {
      plant_name: 'タチガシワ',
      scientific_name: 'Vincetoxicum magnificum',
      family: 'キョウチクトウ科',
      family_latin: 'APOCYNACEAE',
      genus_jp: 'カモメヅル属',
      genus_scientific: 'Vincetoxicum',
      habit: '多年草',
      source: '日本の野生植物 第2巻',
      page: '162',
    },
  ]);

  assert.equal(plantDetails.タチガシワ.family, 'キョウチクトウ科');
  assert.equal(plantDetails.タチガシワ.scientificName, 'Vincetoxicum magnificum');
  assert.equal(plantDetails.タチガシワ.profile.genusJp, 'カモメヅル属');
  assert.equal(plantDetails.カシワ, undefined);
});

test('buildHostPlantDataset keeps a profile on its exact YList heading instead of an alias target', () => {
  const { plantDetails } = buildHostPlantDataset([], {
    aliasToCanonical: {
      ゴヨウマツ: 'ヒメコマツ',
    },
    plants: {
      ゴヨウマツ: {
        familyJp: 'マツ科',
        familyEn: 'Pinaceae',
        scientificName: 'Pinus parviflora',
        aliases: ['ヒメコマツ'],
      },
      ヒメコマツ: {
        familyJp: 'マツ科',
        familyEn: 'Pinaceae',
        scientificName: 'Pinus parviflora var. parviflora',
        aliases: ['ゴヨウマツ'],
      },
    },
  }, [
    {
      plant_name: 'ゴヨウマツ',
      scientific_name: 'Pinus parviflora var. parviflora',
      family: 'マツ科',
      family_latin: 'PINACEAE',
      habit: '常緑高木',
      similar_taxa: 'キタゴヨウ',
      distinguishing_features: '冬芽の先がとがる。',
      source: '日本の野生植物 第1巻',
      page: '20',
    },
  ]);

  assert.equal(plantDetails.ゴヨウマツ.profile.similarTaxa, 'キタゴヨウ');
  assert.equal(plantDetails.ゴヨウマツ.profile.distinguishingFeatures, '冬芽の先がとがる。');
  assert.equal(plantDetails.ヒメコマツ, undefined);
});

test('buildHostPlantDataset drops leaked Japanese genus names when Latin genus conflicts', () => {
  const { plantDetails } = buildHostPlantDataset([], {
    plants: {
      リンドウ: {
        familyJp: 'リンドウ科',
        familyEn: 'Gentianaceae',
        orderJp: 'リンドウ目',
        orderEn: 'GENTIANALES',
        scientificName: 'Gentiana scabra var. buergeri',
        aliases: [],
      },
    },
  }, [
    {
      plant_name: 'リンドウ',
      scientific_name: 'Gentiana scabra',
      family: 'アカネ科',
      family_latin: 'RUBIACEAE',
      genus_jp: 'センプリ属',
      genus_scientific: 'Swertia',
      habit: '多年草',
      source: '日本の野生植物 第2巻',
      page: '155',
    },
  ]);

  assert.equal(plantDetails.リンドウ.family, 'リンドウ科');
  assert.equal(plantDetails.リンドウ.genus, 'Gentiana');
  assert.equal(plantDetails.リンドウ.profile.genusJp, '');
});

test('buildHostPlantDataset corrects known OCR slips in Japanese genus names', () => {
  const { plantDetails } = buildHostPlantDataset([], {}, [
    {
      plant_name: 'ハコネウツギ',
      scientific_name: 'Weigela coraeensis',
      family: 'スイカズラ科',
      family_latin: 'CAPRIFOLIACEAE',
      genus_jp: 'タニウッギ属',
      genus_scientific: 'Weigela',
      habit: '落葉小高木',
      source: '日本の野生植物 第2巻',
      page: '316',
    },
  ]);

  assert.equal(plantDetails.ハコネウツギ.profile.genusJp, 'タニウツギ属');
});

test('isSuspiciousPlantName filters fragmentary substrate notes but keeps coarse host groups', () => {
  assert.equal(isSuspiciousPlantName('の樹皮下'), true);
  assert.equal(isSuspiciousPlantName('ヤマザクラなどの枯れ木'), true);
  assert.equal(isSuspiciousPlantName('これらの植物と混生していれば'), true);
  assert.equal(isSuspiciousPlantName(',コウマゴヤシ'), true);
  assert.equal(isSuspiciousPlantName('アザミの一種'), false);
  assert.equal(isSuspiciousPlantName('コナラ属の一種'), false);
});

test('植物相調査は同じ島・年の標本を区別し、未収録種も昆虫との関係を作らず掲載する', () => {
  const sample = {
    record_id: 'sample-1', plant_name: 'オニクラマゴケ', locality: '東京都・神津島', survey_year: '1965',
    collection_date: '1965-07', basis: '標本', collector: 'H. Ohba', collection_number: '2012', herbarium: 'TOFO',
    reference: '伊豆諸島植物誌 1', printed_page: '52', source_url: 'https://example.org/source.pdf#page=11',
  };
  const { plantDetails, hostPlantsMap } = buildHostPlantDataset([], {}, [
    { plant_name: 'オニクラマゴケ', family: 'イワヒバ科', habit: '常緑多年草' },
  ], [
    sample, { ...sample, record_id: 'sample-2', collection_date: '1965-12', collection_number: '2082', herbarium: 'TI' },
    { ...sample, record_id: 'observed', basis: '野外観察', collection_date: '', collector: '', collection_number: '', herbarium: '' },
    { ...sample, record_id: 'new', plant_name: 'ヒメクラマゴケ', scientific_name: 'Selaginella heterostachys' },
    { ...sample, record_id: 'other', plant_name: '未登録植物' },
  ]);
  const rows = plantDetails.オニクラマゴケ.floraOccurrences;
  assert.deepEqual(rows.map(row => [row.date, row.number, row.herbarium]), [
    ['1965-07', '2012', 'TOFO'], ['1965-12', '2082', 'TI'], ['1965', '', ''],
  ]);
  assert.match(formatFloraOccurrence(rows[0]), /1965-07.*標本.*採集番号 2012.*標本庫 TOFO/);
  assert.match(formatFloraOccurrence(rows[1], 'en'), /1965-12.*collection no. 2082.*herbarium TI/);
  assert.equal(formatFloraOccurrence(rows[2]), '東京都・神津島 · 1965 · 野外観察');
  assert.equal(formatFloraOccurrence({ date: '1957-09-02', catalogNumber: 'TNS-133457' }), '1957-09-02 · 標本登録番号 TNS-133457');
  assert.equal(rows[0].citation, '伊豆諸島植物誌 1 p. 52');
  assert.equal(rows[0].url, sample.source_url);
  assert.equal(plantDetails.ヒメクラマゴケ.scientificName, 'Selaginella heterostachys');
  assert.ok(collectPlantPageNames(hostPlantsMap, plantDetails).includes('ヒメクラマゴケ'));
  assert.deepEqual(mergePlantEntries({ hostPlants: hostPlantsMap, plantDetails }).ヒメクラマゴケ, []);
  assert.equal(plantDetails.未登録植物, undefined);
  assert.deepEqual(hostPlantsMap, {});
});

test('卵塊や巣は植物以外の利用資源として分類し、同音の植物名を除外しない', () => {
  for (const name of ['卵塊', 'アリの巣', '昆虫の死骸', '動物の毛や鳥の羽', 'ハトの巣', 'モグラの巣', 'カツラマルカイガラムシ']) {
    assert.equal(isNonPlantResourceName(name), true, name);
  }
  for (const name of ['アリノトウグサ', 'ハトムギ', 'フジ']) {
    assert.equal(isNonPlantResourceName(name), false, name);
  }
});
