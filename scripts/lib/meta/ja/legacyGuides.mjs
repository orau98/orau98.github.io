// 廃止した食草ガイド（/guides/ と英語の /en/guides/）へ今も入ってくる検索・外部リンク流入を、現行の植物ページへ回収する。
// 英語の分も同じ植物の表から作るため、ここで書き出す。英語の生成は public/en/ を消すので、作り直すときは generate-meta:all を使う。
import fs from 'fs';
import path from 'path';
import { BASE_ORIGIN, PUBLIC_DIR, PUBLIC_EN_DIR } from '../config.mjs';
import { buildLegacyRedirectHtml } from '../legacyRedirects.mjs';
import { DEFER_EN_ALTERNATES, recordEnGuideRedirect } from './enAlternates.mjs';
import { toSafePlantFileName } from './plantNames.mjs';

// GA4 の直近28日ランディングページで実流入を確認した、削除済みガイドURL。
// 旧AI量産ガイド本文は復元せず、意味的に同一の現行植物プロフィールへ恒久移転する。
const LEGACY_TRAFFIC_GUIDE_PLANTS = Object.freeze([
  ['keyaki', 'ケヤキ'],
  ['konara', 'コナラ'],
  ['fuji', 'フジ'],
  ['nemunoki', 'ネムノキ'],
  ['akebia-quinata', 'アケビ'],
  ['asebi', 'アセビ'],
  ['chengiopanax-sciadophylloides', 'コシアブラ'],
  ['chenopodium-album', 'シロザ'],
  ['cornus-kousa-subsp-kousa', 'ヤマボウシ'],
  ['kashiwa', 'カシワ'],
  ['litchi-chinensis', 'レイシ'],
  ['magnolia-obovata', 'ホオノキ'],
  ['meliosma-myriantha', 'アワブキ'],
  ['plant-f3ca3f', 'ミネヤナギ'],
  ['sakura', 'サクラ'],
  ['salix-udensis', 'オノエヤナギ'],
  ['schima-wallichii-subsp-noronhae', 'イジュ'],
  ['seitaka-awadachiso', 'セイタカアワダチソウ'],
  ['yamamomo', 'ヤマモモ'],
]);

// 1つの植物に対応しないガイドは、植物の一覧へ恒久移転する。
// categories/ は、GA4で現在も実流入を確認した旧カテゴリURL。
const LEGACY_LIST_GUIDES = Object.freeze([
  ['plants/index.html', '植物から昆虫を探す'],
  ['host-plant-search.html', '食草・寄主植物から昆虫を探す'],
  ['categories/vegetables.html', '野菜につく虫・幼虫'],
  ['categories/fruit-trees.html', '果樹から昆虫を探す'],
]);

const buildGuideRedirectHtml = ({ lang, title, targetPath }) => buildLegacyRedirectHtml({
  lang,
  title,
  targetUrl: `${BASE_ORIGIN}${targetPath}`,
  noindex: false,
});

// 書き出したページ数を返す。英語の生成後に回した分は数えない
export function writeLegacyGuideRedirects(plantNameToEnSlug) {
  const guidesDir = path.join(PUBLIC_DIR, 'guides');
  const englishPlantGuidesDir = path.join(PUBLIC_EN_DIR, 'guides', 'plants');
  for (const dir of [path.join(guidesDir, 'plants'), englishPlantGuidesDir]) {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
  }

  let writtenCount = 0;
  const writeRedirect = (outputPath, html) => {
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, html);
    writtenCount++;
  };

  for (const [legacySlug, plantName] of LEGACY_TRAFFIC_GUIDE_PLANTS) {
    writeRedirect(path.join(guidesDir, 'plants', `${legacySlug}.html`), buildGuideRedirectHtml({
      lang: 'ja',
      title: `${plantName}につく虫 | 昆虫植物図鑑`,
      targetPath: `/plant/${encodeURIComponent(plantName)}/`,
    }));

    const safePlantName = toSafePlantFileName(plantName);
    const outputPath = path.join(englishPlantGuidesDir, `${legacySlug}.html`);
    const html = buildGuideRedirectHtml({
      lang: 'en',
      title: `${plantName} host-plant insects | Insects and Host Plants of Japan`,
      targetPath: `/en/plant/${encodeURIComponent(plantName)}/`,
    });
    if (DEFER_EN_ALTERNATES) {
      // 英語ページの有無は英語の生成後に決まるので、書き出しは apply-meta-en-alternates.mjs に任せる
      recordEnGuideRedirect({ kind: 'plant', key: safePlantName, outputPath, html });
    } else if (plantNameToEnSlug.get(safePlantName)) {
      writeRedirect(outputPath, html);
    }
  }

  for (const [guidePath, title] of LEGACY_LIST_GUIDES) {
    writeRedirect(path.join(guidesDir, guidePath), buildGuideRedirectHtml({
      lang: 'ja',
      title: `${title} | 昆虫植物図鑑`,
      targetPath: '/plant/',
    }));
  }
  return writtenCount;
}
