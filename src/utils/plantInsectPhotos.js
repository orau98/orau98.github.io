import { globalJapaneseToScientificMapping } from './insectImageMappings.js';
import {
  buildInsectImageBaseCandidates,
  resolveImageBaseCandidates,
} from './insectImageResolver.js';

/**
 * 植物ページの関連昆虫に使う写真のファイル名（拡張子なし）。写真がなければ空文字を返す。
 * 写真の索引は useInsectImageIndex が返すものを渡す。
 * 昆虫一覧の selectInsectImageBase とは違い、種ごとの写真の指定（INSECT_IMAGE_BASE_OVERRIDES）は見ない。
 */
export const resolvePlantInsectPhotoBase = (insect, { imageNames, imageExtensions, normalizedEntries }) => {
  const nameJp = (insect?.name || insect?.japaneseName || '').trim();
  const mapped = globalJapaneseToScientificMapping.get(nameJp);
  const resolvedBases = resolveImageBaseCandidates(
    buildInsectImageBaseCandidates(insect, mapped),
    {
      imageExtensions,
      imageNames,
      normalizedEntries,
      includeUnresolved: false,
    },
  );
  return resolvedBases[0] || '';
};

// 関連昆虫を「写真あり（カード表示）」と「写真なし（チップ表示）」に分ける
export const partitionInsectsByPhoto = (list, imageIndex) => {
  const withPhoto = [];
  const withoutPhoto = [];
  (list || []).forEach((insect) => {
    (resolvePlantInsectPhotoBase(insect, imageIndex) ? withPhoto : withoutPhoto).push(insect);
  });
  return { withPhoto, withoutPhoto };
};
