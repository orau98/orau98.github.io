// 日本語の静的ページ（public/meta/）と、種名・植物名のURLや旧URLに置く転送ページを書き出す。
// ここにはデータの読み込みから書き出しまでの流れだけを置き、ページの中身は lib/meta/ja/ で作る。
// 訪問者が見る画面は src/ 側で作る。公開時に postbuild（lib/postbuild/profileMarkup.mjs）がここのHTMLから写すのは、
// head の値と、JavaScript が無いとき用の記録・出典（noscript）だけ。
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { buildImageIndex } from './build-image-index.mjs';
import { getPreviousInsectRouteNames, getReservedInsectRouteOwner } from '../src/utils/insectScientificName.js';
import { getPreviousInsectSection, INSECT_SECTION_CONFIGS, META_PAGE_SECTIONS } from '../src/utils/siteTaxonomy.js';
import { collectionMetaPlantKeys, makeStaticCollectionInsectIndex } from './lib/collectionMeta.mjs';
import { makeNamedSubstrateMetaInsectIndex } from './lib/namedSubstrateMeta.mjs';
import { collectPlantPageNames, isValidPlantName } from './lib/dataLiteBuilders.mjs';
import { queueToyamaiRedirects } from './lib/toyamaiRedirects.mjs';
import { queueStructural7Redirects } from './lib/structural7Redirects.mjs';
import { queueScolytinae2Redirects } from './lib/scolytinae2Redirects.mjs';
import { queueMiccolamiaRedirects } from './lib/miccolamia22679Redirects.mjs';
import { loadMergedTaxonRedirects } from './lib/mergedTaxonRedirects.mjs';
import { BASE_ORIGIN, META_DIR, PLANT_IMAGES_DIR, PUBLIC_DIR, TAXON_AUDIT_PATHS } from './lib/meta/config.mjs';
import {
  buildJapaneseInsectPath,
  getPlantDetailForMeta,
  getReviewedPlantNames,
  plantDetailIndex,
  runtimeInsectRouteById,
} from './lib/meta/ja/dataLite.mjs';
import { loadEnglishSlugMaps, recordEnAlternatePage, writeDeferredEnAlternates } from './lib/meta/ja/enAlternates.mjs';
import { writeHubPages } from './lib/meta/ja/hubPages.mjs';
import { generateInsectHTML } from './lib/meta/ja/insectPage.mjs';
import { buildInsectRecords, findSharedJapaneseNames } from './lib/meta/ja/insectRecords.mjs';
import { writeLegacyGuideRedirects } from './lib/meta/ja/legacyGuides.mjs';
import { getPlantImageFilesForMeta } from './lib/meta/ja/plantImages.mjs';
import { plantPageKey, toSafePlantFileName } from './lib/meta/ja/plantNames.mjs';
import { generatePlantHTML } from './lib/meta/ja/plantPage.mjs';
import { loadSourceRows, resolveSourceCsvPaths } from './lib/meta/ja/sourceCsv.mjs';
import {
  buildLegacyInsectSlug,
  buildLegacyRedirectHtml,
  createLegacyRedirectQueue,
  listLegacyRouteNames,
  writeLegacyRedirects,
} from './lib/meta/legacyRedirects.mjs';
import { createPlantMetaTargetResolver } from './lib/metaPageLinks.mjs';
import { uniqueInsects } from './lib/plantUsage.mjs';

const __filename = fileURLToPath(import.meta.url);
const META_SECTION_KEYS = META_PAGE_SECTIONS.map(({ key }) => key);

// 既存のカスタムページ（*-support-test.html）を退避しておき、生成後に復元する
function backupCustomMetaPages() {
  const filesByType = new Map();
  try {
    META_SECTION_KEYS.forEach(type => {
      const typeDir = path.join(META_DIR, type);
      const preserve = [];
      if (fs.existsSync(typeDir)) {
        try {
          for (const f of fs.readdirSync(typeDir)) {
            if (f.endsWith('-support-test.html')) {
              const p = path.join(typeDir, f);
              try {
                preserve.push({ name: f, content: fs.readFileSync(p, 'utf-8') });
              } catch {}
            }
          }
        } catch {}
      }
      filesByType.set(type, preserve);
    });
  } catch (e) {
    console.warn('preserve custom meta pages warn:', e.message || e);
  }
  return filesByType;
}

function restoreCustomMetaPages(filesByType) {
  try {
    let restored = 0;
    for (const [type, files] of filesByType.entries()) {
      if (!files || files.length === 0) continue;
      const typeDir = path.join(META_DIR, type);
      fs.mkdirSync(typeDir, { recursive: true });
      for (const { name, content } of files) {
        const out = path.join(typeDir, name);
        try { fs.writeFileSync(out, content); restored++; } catch {}
      }
    }
    if (restored > 0) console.log(`Restored custom meta pages: ${restored}`);
  } catch (e) {
    console.warn('restore custom meta pages warn:', e.message || e);
  }
}

// 前回のページを消す。旧URLの転送ページ（public/{種別}/）も、無くなった名前が残らないよう作り直す
function clearGeneratedPages() {
  META_SECTION_KEYS.forEach((type) => {
    fs.rmSync(path.join(PUBLIC_DIR, type), { recursive: true, force: true });
    fs.rmSync(path.join(META_DIR, type), { recursive: true, force: true });
    fs.mkdirSync(path.join(META_DIR, type), { recursive: true });
  });
}

// 種名のURL（/{種別}/{名前}/）に置く転送ページを登録する。以前の名前や種別のURLも同じ種へ送る
function queueInsectLegacyRedirects(legacyRedirects, { id: insectId, type, name: displayName }) {
  const title = `${displayName} | 昆虫植物図鑑`;
  const runtimeRoute = runtimeInsectRouteById.get(insectId);
  const previousSection = getPreviousInsectSection(insectId);
  const routeEntries = [
    runtimeRoute,
    runtimeRoute?.legacyName
      ? { type: runtimeRoute.type, name: runtimeRoute.legacyName }
      : null,
    { type, name: displayName },
  ].filter((entry) => entry?.type && entry?.name);
  const seenRoutes = new Set();
  for (const routeEntry of routeEntries) {
    const reservedId = getReservedInsectRouteOwner(routeEntry.type,routeEntry.name);
    if (reservedId && reservedId !== insectId) continue;
    const legacySlug = buildLegacyInsectSlug(routeEntry.name, insectId);
    const routePath = `/${routeEntry.type}/${legacySlug}/index.html`;
    if (seenRoutes.has(routePath)) continue;
    seenRoutes.add(routePath);
    legacyRedirects.add(routePath, `/meta/${type}/${insectId}.html`, title);
  }
  for (const name of getPreviousInsectRouteNames(insectId)) {
    const routePath = `/${type}/${buildLegacyInsectSlug(name, insectId)}/index.html`;
    if (seenRoutes.has(routePath)) continue;
    const current = buildJapaneseInsectPath({ id: insectId, type, name: displayName }, type);
    legacyRedirects.add(routePath, current, title, 'taxonomy-merge');
  }
  if (previousSection && previousSection !== type) {
    for (const name of new Set([displayName, insectId])) {
      legacyRedirects.add(
        `/${previousSection}/${buildLegacyInsectSlug(name, insectId)}/index.html`,
        `/${type}/${buildLegacyInsectSlug(displayName, insectId)}/`,
        title,
        'taxonomy-merge',
      );
    }
  }
}

// 写真のあるプロフィールのみの植物も、既存のSEO基準ではindex対象。
// 元表記のページが既にある別名はそちらを正規URLとして保ち、新しい重複を作らない。
function listPlantPageNames(hostPlantsMap, allPlantImages) {
  const primaryPageNames = new Set(collectPlantPageNames(hostPlantsMap, plantDetailIndex));
  const photoProfileNames = Object.entries(plantDetailIndex)
    .filter(([name, detail]) => !primaryPageNames.has(name)
      && !(detail?.aliases || []).some((alias) => primaryPageNames.has(alias))
      && getPlantImageFilesForMeta(name, allPlantImages).length > 0)
    .map(([name]) => name);
  return collectPlantPageNames(hostPlantsMap, plantDetailIndex, photoProfileNames);
}

function writeInsectPages({ insects, hostPlantsMap, plantPageNames, insectIdToEnSlug }) {
  const resolvePlantMetaTarget = createPlantMetaTargetResolver({
    plantDetails: plantDetailIndex,
    pageNames: plantPageNames,
  });
  const sharedJapaneseNames = findSharedJapaneseNames(insects);
  insects.forEach((insect) => {
    const html = generateInsectHTML(
      insect,
      insect.type,
      insectIdToEnSlug.get(insect.id),
      hostPlantsMap,
      resolvePlantMetaTarget,
      sharedJapaneseNames,
    );
    const filename = path.join(META_DIR, insect.type, `${insect.id}.html`);
    fs.writeFileSync(filename, html);
    recordEnAlternatePage({ file: filename, kind: 'insect', key: insect.id });
  });
}

// 分類統合で削除した旧IDの静的URLを、正本ページへ恒久転送する。
// 既存の被リンクやブックマークを404にせず、重複ページも再生成しない。
function writeMergedTaxonRedirects(legacyRedirects, insects) {
  const insectById = new Map(insects.map((insect) => [insect.id, insect]));
  const mergedTaxonRedirects = loadMergedTaxonRedirects(TAXON_AUDIT_PATHS);
  for (const redirect of mergedTaxonRedirects) {
    const canonical = insectById.get(redirect.canonicalId);
    if (!canonical) {
      throw new Error(
        `[meta] merged taxon target is missing: ${redirect.duplicateId} -> ${redirect.canonicalId}`,
      );
    }
    if (insectById.has(redirect.duplicateId)) {
      throw new Error(`[meta] merged duplicate still has a canonical page: ${redirect.duplicateId}`);
    }

    const targetPath = `/meta/${canonical.type}/${redirect.canonicalId}.html`;
    const targetUrl = `${BASE_ORIGIN}${targetPath}`;
    const cleanTargetPath = buildJapaneseInsectPath(canonical, canonical.type);
    const title = `${redirect.legacyDisplayName} | 昆虫植物図鑑`;
    const duplicateOutputPath = path.join(META_DIR, canonical.type, `${redirect.duplicateId}.html`);
    fs.writeFileSync(duplicateOutputPath, buildLegacyRedirectHtml({
      lang: 'ja',
      title,
      targetUrl,
      noindex: false,
      redirectKind: 'taxonomy-merge',
    }));

    const canonicalRouteNames = new Set([
      canonical.routeName,
      canonical.name,
      canonical.japaneseName,
    ].map((value) => String(value || '').trim()).filter(Boolean));
    for (const legacyName of listLegacyRouteNames(redirect, canonicalRouteNames)) {
      legacyRedirects.add(
        `/${canonical.type}/${buildLegacyInsectSlug(legacyName, redirect.duplicateId)}/index.html`,
        cleanTargetPath,
        title,
        'taxonomy-merge',
      );
    }
  }
  return mergedTaxonRedirects.length;
}

// 書き出した植物名と、そのページに載せた昆虫を返す
function writePlantPages({
  plantPageNames,
  insects,
  hostPlantsMap,
  plantFamilyByKey,
  allPlantImages,
  plantNameToEnSlug,
  legacyRedirects,
}) {
  const collectionInsectsForDetail = makeStaticCollectionInsectIndex(insects);
  const substrateInsectsForPlant = makeNamedSubstrateMetaInsectIndex(insects, plantPageKey);
  const plantRelatedInsectsMap = new Map();
  plantPageNames.forEach((plantName) => {
    if (!isValidPlantName(plantName)) {
      console.log(`スキップ: 無効な植物名 '${plantName}'`);
      return;
    }
    // 古い和名キーを消さず、植物詳細が付く正規名側にも同じ採集証拠を加える。
    const detail = getPlantDetailForMeta(plantName);
    const relatedInsects = uniqueInsects([
      ...collectionMetaPlantKeys(plantName, detail, plantPageKey, getReviewedPlantNames(plantName))
        .flatMap((key) => hostPlantsMap.get(key) || []),
      ...collectionInsectsForDetail(detail),
      ...substrateInsectsForPlant(plantName),
    ]);
    plantRelatedInsectsMap.set(plantName, relatedInsects);
    const safePlantName = toSafePlantFileName(plantName);
    const plantEnSlug = plantNameToEnSlug.get(safePlantName) || null;
    const plantFamily = plantFamilyByKey.get(plantName) || detail.family || '';
    const html = generatePlantHTML(plantName, relatedInsects, allPlantImages, plantEnSlug, plantFamily);
    const filename = path.join(META_DIR, 'plant', `${safePlantName}.html`);
    fs.writeFileSync(filename, html);
    recordEnAlternatePage({ file: filename, kind: 'plant', key: safePlantName });
    legacyRedirects.add(
      `/plant/${encodeURIComponent(plantName)}/index.html`,
      `/meta/plant/${encodeURIComponent(safePlantName)}.html`,
      `${plantName} | 昆虫植物図鑑`,
    );

    // 旧「植物名(科名).html」URL（統合前に分裂ページとして生成・被リンクされていた分）を、
    // 新しい基底名ページへ noindex+canonical のリダイレクトHTMLで寄せ、既存の
    // インデックス・被リンクを失わせない。ファイル名は旧実ページと同じ生（未エンコード）表記。
    if (plantFamily) {
      const legacyWithFamily = `${plantName}(${plantFamily})`;
      const safeLegacy = toSafePlantFileName(legacyWithFamily);
      if (safeLegacy !== safePlantName) {
        const legacyFilename = path.join(META_DIR, 'plant', `${safeLegacy}.html`);
        fs.writeFileSync(legacyFilename, buildLegacyRedirectHtml({
          lang: 'ja',
          title: `${plantName} | 昆虫植物図鑑`,
          // canonicalは絶対URL必須（相対だとSEO監査が失敗し、クローラにも曖昧）
          targetUrl: `${BASE_ORIGIN}/plant/${encodeURIComponent(plantName)}/`,
        }));
      }
    }
  });
  return plantRelatedInsectsMap;
}

function logSummary({
  insects,
  plantCount,
  skippedPlantCount,
  legacyRedirects,
  unwrittenRedirectCount,
  mergedTaxonCount,
  guideRedirectCount,
}) {
  console.log(`メタページ生成完了:`);
  for (const { type, label } of INSECT_SECTION_CONFIGS) {
    console.log(`- ${label}: ${insects.filter((insect) => insect.type === type).length}種`);
  }
  console.log(`- 食草: ${plantCount}種`);
  console.log(`- レガシールート redirect: ${legacyRedirects.redirects.size}件`);
  console.log(`- 統合分類群ID redirect: ${mergedTaxonCount}件`);
  console.log(`- 実流入ガイド redirect: ${guideRedirectCount}件`);
  if (skippedPlantCount > 0) {
    console.log(`- スキップされた無効な植物: ${skippedPlantCount}件`);
  }
  if (legacyRedirects.conflicts > 0) {
    console.warn(`[meta] レガシールート競合をスキップ: ${legacyRedirects.conflicts}件`);
  }
  if (unwrittenRedirectCount > 0) {
    console.warn(`[meta] レガシールート書き出しをスキップ: ${unwrittenRedirectCount}件`);
  }
}

// 画像ファイルリストを生成する関数
function generateImageFileLists() {
  console.log('\n画像ファイルリストを生成中...');

  buildImageIndex();

  // 植物画像ファイルリストの生成（昆虫の失敗に関わらず続行）
  try {
    if (fs.existsSync(PLANT_IMAGES_DIR)) {
      const plantImages = fs.readdirSync(PLANT_IMAGES_DIR)
        .filter(file => file.match(/\.(jpg|jpeg|png|gif|webp)$/i))
        .map(file => file.replace(/\.[^.]+$/, ''))
        .sort();
      fs.writeFileSync(path.join(PUBLIC_DIR, 'plant_image_filenames.txt'), plantImages.join('\n') + '\n');
      console.log(`- 植物画像リスト生成完了: ${plantImages.length}件`);
    } else {
      console.log('植物画像ディレクトリが見つかりませんでした（skipping）。');
    }
  } catch (error) {
    console.error('植物画像ファイルリスト生成時にエラー:', error);
  }
}

// メインの生成処理
async function generateMetaPages() {
  console.log('メタページ生成を開始します...');

  // 先に必須CSVの存在を確認（欠損時に既存メタページを消さない）
  const csvPaths = resolveSourceCsvPaths();
  if (!csvPaths) {
    process.exitCode = 1;
    return;
  }

  const customPages = backupCustomMetaPages();
  clearGeneratedPages();
  const { insectIdToEnSlug, plantNameToEnSlug } = loadEnglishSlugMaps();

  try {
    const allPlantImages = fs.existsSync(PLANT_IMAGES_DIR)
      ? fs.readdirSync(PLANT_IMAGES_DIR).filter(file =>
          /\.jpe?g|\.png|\.gif|\.webp$/i.test(file)
        )
      : [];
    console.log(`${allPlantImages.length}件の植物画像を読み込みました。`);
    const sourceRows = loadSourceRows(csvPaths);
    const { insects, hostPlantsMap, plantFamilyByKey } = buildInsectRecords(sourceRows);

    // 旧URLが重なると先に登録した転送先が残るため、登録は 種 → 統合で消えた種 → 植物 の順にする
    const legacyRedirects = createLegacyRedirectQueue();
    insects.forEach((insect) => queueInsectLegacyRedirects(legacyRedirects, insect));

    console.log(`[meta] 種ページを書き出します（共起昆虫リンク付き）: ${insects.length}件`);
    const plantPageNames = listPlantPageNames(hostPlantsMap, allPlantImages);
    writeInsectPages({ insects, hostPlantsMap, plantPageNames, insectIdToEnSlug });
    const mergedTaxonCount = writeMergedTaxonRedirects(legacyRedirects, insects);
    const structural7Noindex=queueStructural7Redirects({locale:'ja',canonicalById:new Map(insects.map(i=>[i.id,i])),resolveTarget:i=>buildJapaneseInsectPath(i,i.type),legacyRedirects,publicDir:PUBLIC_DIR});
    for(const route of queueToyamaiRedirects({locale:'ja',canonicalById:new Map(insects.map(i=>[i.id,i])),resolveTarget:i=>buildJapaneseInsectPath(i,i.type),legacyRedirects,publicDir:PUBLIC_DIR}))structural7Noindex.add(route);
    const sc2Aliases=queueScolytinae2Redirects({locale:'ja',canonicalById:new Map(insects.map(i=>[i.id,i])),resolveTarget:i=>buildJapaneseInsectPath(i,i.type),legacyRedirects,publicDir:PUBLIC_DIR});
    const miccolamiaRoutes = queueMiccolamiaRedirects({locale:'ja',canonicalById:new Map(insects.map(i=>[i.id,i])),resolveTarget:i=>buildJapaneseInsectPath(i,i.type),legacyRedirects,publicDir:PUBLIC_DIR});
    const plantRelatedInsectsMap = writePlantPages({
      plantPageNames,
      insects,
      hostPlantsMap,
      plantFamilyByKey,
      allPlantImages,
      plantNameToEnSlug,
      legacyRedirects,
    });
    const guideRedirectCount = writeLegacyGuideRedirects(plantNameToEnSlug);
    const unwrittenRedirectCount = writeLegacyRedirects(legacyRedirects.redirects, {
      publicDir: PUBLIC_DIR,
      lang: 'ja',
      logPrefix: '[meta]',
      pageOptions: routePath=>({noindex:sc2Aliases.has(routePath)||((structural7Noindex.has(routePath)||miccolamiaRoutes.has(routePath))&&!routePath.endsWith('/index.html')), preserveQueryAndHash:structural7Noindex.has(routePath)&&routePath.endsWith('/index.html')}),
    });
    logSummary({
      insects,
      plantCount: plantRelatedInsectsMap.size,
      skippedPlantCount: plantPageNames.length - plantRelatedInsectsMap.size,
      legacyRedirects,
      unwrittenRedirectCount,
      mergedTaxonCount,
      guideRedirectCount,
    });

    generateImageFileLists();
    // 一覧ページは内部リンク強化・クロール補助なので、作れなくても個別ページは公開する
    try {
      writeHubPages({ insectsData: sourceRows.insectsData, plantRelatedInsectsMap, plantFamilyByKey });
    } catch (e) {
      console.warn('メタインデックス生成で警告:', e.message || e);
    }
    restoreCustomMetaPages(customPages);
  } catch (error) {
    console.error('メタページ生成中にエラーが発生しました:', error);
    process.exitCode = 1;
  }
}

// テンプレートは個別ページ検査からimportできるようにし、CLIだけがファイルを書き出す。
export { generateInsectHTML, generatePlantHTML, plantPageKey };
if (process.argv[1] && fs.existsSync(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(__filename)) {
  generateMetaPages().then(writeDeferredEnAlternates);
}
