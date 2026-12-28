import { buildInsectPath } from './insectSlug.js';
import { buildPlantPath } from './siteTaxonomy.js';

const cicadaMoth = ['moth', 'セミヤドリガ', 'Epipomponia nawai'];
const cicadas = ['ヒグラシ', 'アブラゼミ', 'ミンミンゼミ', 'ヒメハルゼミ', 'ニイニイゼミ'];

// Old links are still in circulation. The cited host records could not be
// substantiated (plant-name-coverage-2026-12-27.json). No replacement taxon
// can be inferred. Keep these distinct from spelling redirects and synonyms.
export const WITHDRAWN_PLANT_RECORDS = new Map([
  ['マングローブ', {
    family: '', resource: 'mangrove', insects: [['moth', 'リュウキュウフトスジエダシャク', 'Cleora injectaria']],
    plants: [['メヒルギ', 'Kandelia obovata'], ['オヒルギ', 'Bruguiera gymnorhiza'], ['オオバヒルギ', 'Rhizophora stylosa'], ['シシアクチ', 'Ardisia quinquegona']],
  }],
  ['カエデ科', { family: '', insects: [['moth', 'クロテンフユシャク', 'Inurois membranaria']], resource: 'mapleFamily' }],
  ['モクレン科', { family: 'モクレン科', insects: [['moth', 'ツシマシロドクガ', 'Arctornis album']], resource: 'magnoliaFamily' }],
  ['オオススキ', { family: '', insects: [['butterfly', 'コジャノメ', 'Mycalesis francisca']] }],
  ['オオバコケミズ', { family: 'イラクサ科', insects: [['butterfly', 'ヤエヤマムラサキ', 'Hypolimnas anomala']] }],
  ['コウシュンウシノケグサ', { family: '', insects: [['butterfly', 'マサキウラナミジャノメ', 'Ypthima masakii']] }],
  ['コバノイワガネ', { family: 'イラクサ科', insects: [['butterfly', 'ヤエヤマムラサキ', 'Hypolimnas anomala']] }],
  ['シロウメモドキ', { family: 'マメ科', insects: [['moth', 'ヨモギホソツツミノガ', 'Coleophora enkomiella']] }],
  ['タイワンウシノケグサ', { family: 'イネ科', insects: [['butterfly', 'マサキウラナミジャノメ', 'Ypthima masakii'], ['butterfly', 'リュウキュウヒメジャノメ', 'Mycalesis madjicosa']] }],
  ['タカサゴカエデ', { family: 'ムクロジ科', insects: [['moth', 'ツマキエダシャク', 'Platycerota incertaria']] }],
  ['ナガバノアリアケスミレ', { family: '', insects: [['butterfly', 'オオウラギンスジヒョウモン', 'Argyronome ruslana']] }],
  ['ヒメカラスウリ', { family: 'ウリ科', insects: [['moth', 'オキナワクロテンヒメシャク', 'Scopula nesciaria']] }],
  ['ヤギ類', { family: 'ヤナギ科', insects: [['moth', 'ツマキウスグロエダシャク', 'Scionomia anomala']] }],
  ['ヤマワサビ', { family: 'ラン科', insects: [['moth', 'ウチョウランハモグリコガ', 'Acrolepiopsis orchidophaga']] }],
  ['高山植物', { family: '', insects: [['moth', 'タケウチエダシャク', 'Biston takeuchii']] }],
  // Former plant URLs that belong to the resource list on insect pages.
  ...cicadas.map(name => [name, { family: 'セミ科', insects: [cicadaMoth], resource: 'cicada' }]),
  ['クマゼミ', { family: 'セミ科', insects: [cicadaMoth], resource: 'correction' }],
  ['貯蔵穀物', { family: '', insects: [
    ['moth', 'コクガ', 'Nemapogon granella'],
    ['moth', 'コクマルハキバガ', 'Martyringa xeraula'],
  ], resource: 'grain' }],
  ['これらの加工品', { family: '', insects: [['moth', 'クロスジイガ', 'Niditinea striolella']], resource: 'products' }],
]);

export function withdrawnPlantMetaPaths(name, locale) {
  const record = WITHDRAWN_PLANT_RECORDS.get(name);
  if (!record) return [];
  if (locale === 'en') return [`en/meta/plant/${name}.html`];
  const paths = [`meta/plant/${name}.html`];
  if (record.family) paths.push(`meta/plant/${name}(${record.family}).html`);
  return paths;
}

export function getPlantWithdrawal(name, locale = 'ja') {
  const record = WITHDRAWN_PLANT_RECORDS.get(name);
  if (!record) return null;
  const en = locale === 'en';
  const resources = {
    mangrove: en
      ? ['Host plants of Cleora injectaria', 'The Japanese moth guide (vol. 1, p. 160) describes mangrove forests as habitat. It lists three mangrove species as hosts and a separate record from Ardisia quinquegona on Okinawa Island.']
      : ['リュウキュウフトスジエダシャクの寄主', '『日本産蛾類標準図鑑』第1巻160頁の「マングローブ」は生息環境を指します。幼虫が見つかったのはメヒルギ、オヒルギ、オオバヒルギです。沖縄島ではシシアクチも寄主として記録されています。'],
    mapleFamily: en
      ? ['Correction to the host family list', 'Page 201 of volume 1 lists six families for Inurois membranaria. Aceraceae was added in transcription.']
      : ['クロテンフユシャクの食草の訂正', '『日本産蛾類標準図鑑』第1巻201頁の寄主欄にある6科にカエデ科は含まれません。転記時に追加された記録を取り下げました。'],
    magnoliaFamily: en
      ? ['Correction to the host plant name', 'Page 142 of volume 2 records Mongolian oak (Fagaceae) in continental Asia. Magnoliaceae was a transcription error.']
      : ['ツシマシロドクガの食草の訂正', '『日本産蛾類標準図鑑』第2巻142頁にあるのは大陸でのモンゴリナラ（ブナ科）の記録です。旧ページの「モクレン科」は転記の誤りでした。'],
    cicada: en
      ? [`Cicada host: ${name}`, 'This cicada is a host of the moth larva. See the moth profile for the record and source.']
      : [`${name}への寄生記録`, 'セミヤドリガの幼虫が寄生するセミです。寄主の一覧と出典はセミヤドリガのページにあります。'],
    correction: en
      ? ['Correction to the cicada host record', 'The cited list on page 317 gives ツクツクボウシ (Meimuna opalifera) in this position. The former entry for クマゼミ was a transcription error.']
      : ['セミヤドリガの寄主名の訂正', '『日本産蛾類標準図鑑』第3巻317頁の寄主欄で、4番目のセミはツクツクボウシです。旧ページの「クマゼミ」は転記の誤りでした。'],
    products: en
      ? ['Products made from animal hair or feathers', 'The source refers to products made from mammal hair or bird feathers. See the moth profile for the feeding record.']
      : ['哺乳類の毛や鳥類の羽毛の加工品', '旧ページの「これらの加工品」は、哺乳類の毛や鳥類の羽毛を加工したものを指します。食餌の記録と出典はクロスジイガのページにあります。'],
    grain: en
      ? ['Stored grain', 'The sources list stored grain without specifying a plant species. See the moth profiles for the feeding records and sources.']
      : ['貯蔵穀物を食べる昆虫', '出典には穀物の種類が記されていません。食餌の記録と出典は、各昆虫のページにあります。'],
  };
  const [heading, description] = resources[record.resource] || [];
  return {
    heading: heading || (en ? `Withdrawn record for ${name}` : `「${name}」の旧記録`),
    description: description || (en
      ? 'The cited sources did not support this host plant entry. See the insect profiles below for current records and references.'
      : '出典からこの植物名を確認できなかったため、食草の記録を取り下げました。現在の記録と出典は、昆虫のページで確認できます。'),
    links: [
      ...record.insects.map(([type, insectName, scientificName]) => ({
        path: buildInsectPath({ type, name: insectName }, locale),
        label: en ? scientificName : insectName,
      })),
      ...(record.plants || []).map(([plant, scientificName]) => ({
        path: buildPlantPath(plant, locale), label: en ? scientificName : plant,
      })),
    ],
  };
}
