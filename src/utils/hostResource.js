const cicadaHosts = new Set([
  'ヒグラシ', 'アブラゼミ', 'ミンミンゼミ', 'ツクツクボウシ', 'ヒメハルゼミ', 'ニイニイゼミ',
]);
const storedGrain = '貯蔵穀物';
const featherProducts = '哺乳類の毛や鳥類の羽毛の加工品';

// Exact resource labels migrated from the former plant-host role. Retain
// their previously established English species index eligibility without
// extending indexing to historical non-plant records in this change.
export const RECLASSIFIED_NON_PLANT_RESOURCE_NAMES = new Set([
  '粉状地衣類',
  '地衣類',
  'ツリガネタケ',
  'ヒトクチタケ',
  'サルノコシカケ類',
  'オオミダレアミタケ',
  'マンネンタケ',
  'シイタケ',
  'ツツハナバチの集めた花粉団子',
  'アリ類幼虫',
  '羊毛と毛皮',
  '羊毛と毛皮の加工品',
  '羽毛や鳥のペレット',
  '哺乳類の毛や鳥類の羽毛',
  '鰹節',
  'フクロウのペリット',
  '動物',
  '猛禽類のペリット',
  '鳥の羽',
  'ペレット',
  '昆虫',
  'カビ',
  '倒木のカビ',
  '葉状地衣',
  'イボタコスガ',
  'エノキタケ',
  'シハイタケ',
  'ニクウスバタケ',
  'カワウソタケ',
  'エブリコ',
  'エビタケ',
  'ミイロアミタケ',
  // 日本産蛾類標準図鑑3 pp. 120, 126, 215, 317
  storedGrain,
  featherProducts,
  ...cicadaHosts,
]);

export const NON_PLANT_RESOURCE_NAMES = new Set([
  'ヤマアリ類の巣材の一部',
  '巣材',
  '落葉',
  '卵塊',
  'アリの巣',
  '昆虫の死骸',
  '動物の毛や鳥の羽',
  'ハトの巣',
  'モグラの巣',
  'カツラマルカイガラムシ',
  '魚粉',
  '羽毛',
  '動物の毛皮',
  '毛織物',
  'シリアル食品',
  '食用の豆類',
  // Sakabe (1988), 蛾類通信 148 p. 365: this named lichen is cocoon
  // material / inferred food, not a plant host. Keep the exact name only.
  'オオキゴケ',
  ...RECLASSIFIED_NON_PLANT_RESOURCE_NAMES,
]);

const NON_PLANT_RESOURCE_PATTERNS = [
  /枯(?:れ)?(?:葉|木|枝|草|ススキ|果)/,
  /朽ち(?:木|葉|た)/,
  /落ち葉/,
  /樹皮(?:下)?/,
  /材部/,
  /菌類/,
  /キノコ/,
  /カワラタケ/,
];

export const isNonPlantResourceName = (value = '') => {
  const name = String(value || '').trim();
  if (!name) return false;
  return NON_PLANT_RESOURCE_NAMES.has(name) || NON_PLANT_RESOURCE_PATTERNS.some((pattern) => pattern.test(name));
};

const deadLeaves = (part) => /^(?:枯れ?葉|落ち?葉)$/.test(String(part || '').trim());
const unidentifiedPlants = new Set(['不明', '不詳', '植物', '樹木', '広葉樹', '針葉樹', '草本', '落葉樹', '常緑樹']);

export const isNamedDeadLeafRecord = (record = {}) => {
  const name = String(record.name || record.plant_name || '').trim();
  return Boolean(name) && deadLeaves(record.plantPart || record.plant_part)
    && !unidentifiedPlants.has(name) && !isNonPlantResourceName(name);
};

// The migration retains a documented species association, not a plant host.
// Require the exact converted name, resource role and an explicit source.
export const hasReclassifiedNonPlantEvidence = (records = []) =>
  records.some(record =>
    RECLASSIFIED_NON_PLANT_RESOURCE_NAMES.has(String(record?.name || record?.plant_name || '').trim()) &&
    record?.resourceType === 'substrate' &&
    Boolean(String(record?.reference || '').trim()));

export const getHostResourceType = (name = '', plantPart = '') =>
  isNonPlantResourceName(name) || deadLeaves(plantPart) ? 'substrate' : 'plant';

export const isPlantHostRecord = (record) =>
  !record || (record.resourceType !== 'substrate' &&
    getHostResourceType(record.name || record.plant_name, record.plantPart || record.plant_part) === 'plant');

// Apply only to the reviewed animal hosts and food records. Keep mixed
// plant, flower and substrate sections separate when a plant is present.
export function resourceOnlyHeading(records, isEnglish = false) {
  if (!records?.length || records.some(isPlantHostRecord)) return '';
  const names = records.map(record => record.name || record.plant_name);
  if (names.every(name => cicadaHosts.has(name))) return isEnglish ? 'Insect hosts' : '寄主昆虫';
  if (names.includes(storedGrain) || names.includes(featherProducts)) return isEnglish ? 'Food' : '食餌';
  return '';
}

// 採集先が植物であることは、摂食・訪花を意味しない。出典の明示区分だけを
// 認識し、備考に「採集」があるだけの別区分は変更しない。
// Explicit source roles for plant associations that do not demonstrate feeding.
const NON_FEEDING_PLANT_TYPES = new Set(['採集植物', '産卵植物', '摂食未確認']);
export const getNonFeedingPlantType = (record) => {
  const type = String(typeof record === 'string' ? record : record?.observationType || record?.observation_type || '')
    .normalize('NFKC').trim();
  return NON_FEEDING_PLANT_TYPES.has(type) ? type : '';
};

export const isCollectionPlantRecord = (record) =>
  Boolean(record && getNonFeedingPlantType(record)
    && (isPlantHostRecord(record) || isNamedDeadLeafRecord(record)));

// 昆虫一覧と詳細で使う植物名から括弧内の科名だけを除く。部位などの注記は残す。
export const cleanPlantName = (plant) => {
  if (!plant || typeof plant !== 'string') return '';
  return plant.replace(/[（(][^）)]*科[^）)]*[）)]/g, '').trim();
};
