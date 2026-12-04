import { isUnambiguousPlantAlias } from './plantNameUtils.js';

// Catalogue aliases include collective names (e.g. キイチゴ) and historical
// lumpings. Only use independently documented synonyms of the same concept.
const verifiedNames = new Map([
  // https://www.amami.or.jp/seibutsusigen/detail_plant/plant_detail_387.html
  ['ホソバタブ', 'Machilus japonica'],
  // https://www.tokyo-park.or.jp/park/hachijo/creature/detail/0300.html
  ['ヤブガラシ', 'Causonis japonica'],
  // https://www.hro.or.jp/forest/research/fpri/koho/default/doumoku-index/doronoki.html
  ['ドロヤナギ', 'Populus suaveolens'],
  // https://www.ffpri.go.jp/skk/kenkyushokai/sikokudoshokubutu/nezu.html
  ['ネズ', 'Juniperus rigida'],
  // https://www.nies.go.jp/biodiversity/invasive/DB/detail/80150.html
  ['ニセアカシア', 'Robinia pseudoacacia'],
  // https://www.kahaku.go.jp/research/activities/project/hotspot_japan/ryukyus/db/S576.html
  ['アシ', 'Phragmites australis'],
  // https://www.ffpri.go.jp/kys/business/jumokuen/jumoku/zukan/tuburajii.html
  ['コジイ', 'Castanopsis cuspidata'],
  // https://www.rinya.maff.go.jp/tohoku/sidou/jumoku/shubetu/ogarabana.html
  ['ホザキカエデ', 'Acer ukurunduense'],
  // https://www.rinya.maff.go.jp/kyusyu/gigyutu/pdf/mi.pdf#page=5
  ['ヨグソミネバリ', 'Betula grossa'],
  // https://www.rinya.maff.go.jp/tohoku/sidou/jumoku/shubetu/huji.html
  ['ノダフジ', 'Wisteria floribunda'],
  // https://www.kahaku.go.jp/research/db/botany/wild_p100/spring/12_irohakaede.html
  ['イロハカエデ', 'Acer palmatum'],
  ['タカオカエデ', 'Acer palmatum'],
  // https://www.rinya.maff.go.jp/tohoku/sidou/jumoku/shubetu/aotodo.html
  ['アオモリトドマツ', 'Abies mariesii'],
]);

const aliasIndexes = new WeakMap();

// A single row in the site index is insufficient for these collective names,
// cultivated groups, or names used for different taxa in the source lists.
const unsafeAliases = new Set([
  'インゲン', 'カエデ', 'カボチャ', 'カイドウ', 'キイチゴ', 'クローバー', 'コウゾ', 'ツツジ',
  'ツバキ', 'トリカブト', 'ナラ', 'ニレ', 'ノバラ', 'ハコヤナギ', 'バラ', 'ブドウ', 'ポプラ',
  'タイワントリアシ', 'ハコベ', 'カラスノエンドウ', 'シャクナゲ',
  'オオハシバミ', 'キウイフルーツ', 'キタヨシ', 'キンセンカ', 'ギンモクセイ', 'ケチヂミザサ',
  'コバノトネリコ', 'シマシャリンバイ', 'シロタエギク', 'シロバナシャクナゲ', 'ハマヨモギ',
  'ブンタン', 'ホソバガシワ', 'ホップ', 'モクマオウ', 'ヤンバルアワブキ', 'レタス',
  'アスパラガス', 'オレンジ', 'カンナ', 'クロタラリア', 'クロトン', 'バーベナ', 'ヒバ',
  'ラズベリー', 'ランタナ', 'ルナリア', 'オカボ', 'ケナシスミレ', 'シロバナエンレイソウ',
  'ナガボノアカワレモコウ', 'ナガボノシロワレモコウ', 'ハナダイコン', 'ミヤコワスレ',
]);

function indexAliases(details) {
  const owners = new Map();
  for (const row of Object.values(details)) {
    for (const aliases of [row?.aliases, row?.aliasNames]) {
      if (!Array.isArray(aliases) && !(aliases instanceof Set)) continue;
      for (const alias of aliases) {
        if (!owners.has(alias)) owners.set(alias, row);
        else if (owners.get(alias) !== row) owners.set(alias, null);
      }
    }
  }
  aliasIndexes.set(details, owners);
  return owners;
}

// A candidate still needs independent corroboration of both the original
// Japanese label and its scientific name before it can select a map taxon.
export function observationAliasCandidate(label, details, family = '') {
  if (!details || Object.hasOwn(details, label) || !/^[ァ-ヶー・]+$/u.test(label)
    || !isUnambiguousPlantAlias(label) || unsafeAliases.has(label)) return '';
  const row = (aliasIndexes.get(details) || indexAliases(details)).get(label);
  if (!row?.scientificName) return '';
  if (verifiedNames.has(label) && verifiedNames.get(label) !== row.scientificName) return '';
  if (family && ![row.familyName, row.family, row.familyLatin].includes(family)) return '';
  return row.scientificName;
}

export function observationAliasScientificName(label, details, family = '') {
  return verifiedNames.has(label) ? observationAliasCandidate(label, details, family) : '';
}
