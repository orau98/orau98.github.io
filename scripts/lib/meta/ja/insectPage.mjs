// 日本語の種ページ（/meta/{種別}/{昆虫ID}.html）。
import {
  formatInsectScientificNameHTML as formatScientificNameHTML,
  splitInsectScientificName,
} from '../../../../src/utils/insectScientificName.js';
import { buildPlantPath, INSECT_SECTION_CONFIGS } from '../../../../src/utils/siteTaxonomy.js';
import { collectionMetaLinksForInsect, renderCollectionMetaSection } from '../../collectionMeta.mjs';
import { sourceNonfeedingMetaViewForInsect, renderNamedSubstrateMetaSection } from '../../namedSubstrateMeta.mjs';
import { isValidPlantName } from '../../dataLiteBuilders.mjs';
import { hasFlowerVisitWithoutAdultStage } from '../../../../src/utils/flowerVisitPlants.js';
import { getPlantInsectUsage, getPlantUsage, getSubstrateLabels } from '../../plantUsage.mjs';
import { resourceOnlyHeading } from '../../../../src/utils/hostResource.js';
import { renderDetailAdSlot } from '../ads.mjs';
import { BASE_ORIGIN } from '../config.mjs';
import { buildRobotsContent, escapeHtml } from '../html.mjs';
import { buildHeroPreloadLink, buildResponsivePictureHtml, resolveInsectImageUrl } from '../images.mjs';
import { buildBreadcrumbData, buildFaqPageData } from '../structuredData.mjs';
import { buildInsectCitationEntries, renderCitationListHtml, renderCitationSummaryHtml } from './citations.mjs';
import { buildEnglishInsectPath, buildJapaneseInsectPath, plantDetailIndex } from './dataLite.mjs';
import { renderEnAlternate } from './enAlternates.mjs';
import { splitAlternativeNames, uniqueNonEmpty } from './insectNames.mjs';
import {
  buildInsectDescriptions,
  buildInsectFaqItems,
  buildInsectKeywordList,
  parseHostPlantNames,
} from './insectText.mjs';
import {
  buildExplorerSearchPath,
  buildWebPageData,
  renderFaqSection,
  renderProfileHead,
  renderSiteHeader,
} from './pageShell.mjs';
import { extractPlantFamilySuffix, normalizePlantName, plantPageKey, toSafePlantFileName } from './plantNames.mjs';

const INSECT_TYPE_NAMES = Object.fromEntries(
  INSECT_SECTION_CONFIGS.map(({ type, label }) => [type, label]),
);
const INSECT_DEFAULT_FAMILIES = Object.fromEntries(
  INSECT_SECTION_CONFIGS.map(({ type, defaultFamilyName }) => [type, defaultFamilyName]),
);

// 英語単語をイタリック体にフォーマットする関数
function formatEnglishWordsInItalic(text) {
  if (!text || typeof text !== 'string') {
    return text;
  }

  // 既に<em>タグがある場合は、一度削除
  text = text.replace(/<\/?em>/g, '');

  // 日本語文字が含まれる単語は除外
  const isJapanese = (word) => /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/.test(word);

  // 英語の単語をすべて見つけて置換（重複を許可）
  text = text.replace(/\b([A-Za-z]+)\b/g, (match, word) => {
    // 日本語が含まれていない場合はイタリック体にする
    if (!isJapanese(word)) {
      return `<em>${word}</em>`;
    }
    return match;
  });

  return text;
}

function computeInsectRobotsContent(insect) {
  const name = String(insect?.japaneseName || insect?.name || '').trim();
  if (!name || name === '不明') {
    return buildRobotsContent(false);
  }
  // 種名検索での発見性を優先し、昆虫の個別種ページは原則 index へ。
  // 食草が未整理でも、和名・学名・分類だけでロングテール検索の入口になる。
  return buildRobotsContent(true);
}

// --- 食草ガイドへの内部リンク ---
// 食草ガイドは廃止したため、種ページからガイドへの逆リンクは生成しない（no-op）。
// 本文の差し込み位置は残す。行ごと消すと、公開済みの全ページの空白が変わる。
const renderHostPlantGuideLinks = () => '';

function renderPlantItems(plants, resolvePlantMetaTarget) {
  return plants.map((plant) => {
    const normalizedPlant = normalizePlantName(plant);
    if (!isValidPlantName(normalizedPlant)) {
      return `<li>${escapeHtml(plant)}</li>`;
    }
    // リンク先は科名を除いた正規ページ（統合先）。科名は隣接テキストで補足表示する。
    const key = plantPageKey(plant);
    const fam = extractPlantFamilySuffix(normalizedPlant);
    const targetName = resolvePlantMetaTarget ? resolvePlantMetaTarget(key) : '';
    const label = escapeHtml(key);
    const familyLabel = fam ? `（${escapeHtml(fam)}）` : '';
    if (!targetName) {
      return `<li>${label}${familyLabel}</li>`;
    }
    const safeTargetName = toSafePlantFileName(targetName);
    return `<li><a href="${buildPlantPath(safeTargetName, 'ja')}">${label}</a>${familyLabel}</li>`;
  }).join('');
}

// --- 同じ食草を利用する他の昆虫（共起昆虫）---
// hostPlantsMap（食草→昆虫の逆引き）から、この種と食草を共有する
// 他の昆虫を抽出して相互リンクする。各種ページの内容を厚くし(薄い・定型コンテンツの是正)、
// 種↔種の内部リンク網を密にしてクロール到達性とトピック関連性を高める。
function renderCoOccurringInsects(insect, fallbackType, hostPlantsArray = [], hostPlantsMap = null) {
  if (!hostPlantsMap || !hostPlantsArray.length) return '';
  const selfId = insect && insect.id;
  const seen = new Map();
  for (const plant of hostPlantsArray) {
    const list = hostPlantsMap.get(plantPageKey(plant));
    if (!Array.isArray(list)) continue;
    for (const other of list) {
      if (!other || !other.id || other.id === selfId) continue;
      if (!getPlantInsectUsage(other, plant, plantPageKey).host) continue;
      const name = other.japaneseName || other.name;
      if (!name) continue;
      if (!seen.has(other.id)) {
        seen.set(other.id, { id: other.id, name, type: other.type || fallbackType });
      }
    }
  }
  const others = [...seen.values()];
  if (!others.length) return '';
  const shown = others.slice(0, 20);
  const items = shown
    .map((o) => `<li><a href="${buildJapaneseInsectPath(o, o.type)}">${o.name}</a></li>`)
    .join('');
  return `
      <section class="co-occurring">
        <h3>同じ食草を利用する他の昆虫</h3>
        <p>${insect.japaneseName}と食草を共有する昆虫が${others.length}種知られています${others.length > shown.length ? `（うち${shown.length}種を表示）` : ''}：</p>
        <ul>${items}</ul>
      </section>`;
}

function buildInsectEntityData({
  insect,
  familyName,
  description,
  keywords,
  pageUrl,
  entityId,
  imageObject,
  citations,
}) {
  const data = {
    '@context': 'https://schema.org',
    '@id': entityId,
    '@type': ['Animal', 'Species'],
    name: insect.japaneseName,
    alternateName: uniqueNonEmpty([insect.scientificName, insect.japaneseName, ...splitAlternativeNames(insect.alternativeNames)]),
    scientificName: insect.scientificName || '',
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': pageUrl,
    },
    identifier: {
      '@type': 'PropertyValue',
      propertyID: 'species_id',
      value: insect.id,
    },
    classification: {
      '@type': 'Taxon',
      taxonRank: 'species',
      parentTaxon: {
        '@type': 'Taxon',
        name: familyName,
        taxonRank: 'family',
      },
    },
    description,
    keywords,
    url: pageUrl,
    inLanguage: 'ja',
    author: {
      '@type': 'Organization',
      name: '昆虫植物図鑑',
    },
    publisher: {
      '@type': 'Organization',
      name: '昆虫植物図鑑',
    },
  };
  if (citations.length > 0) data.citation = citations;
  if (imageObject) data.image = imageObject;
  return data;
}

/**
 * enSlugEntry: 英語ページのある種だけ渡す
 * hostPlantsMap: 植物ページのキー → その植物を利用する昆虫（同じ食草の昆虫を並べるのに使う）
 * resolvePlantMetaTarget: 植物名 → 実在する植物ページの名前（無ければ空）
 * sharedJapaneseNames: 2種以上が使っている和名
 */
export function generateInsectHTML(
  insect,
  type,
  enSlugEntry = null,
  hostPlantsMap = null,
  resolvePlantMetaTarget = null,
  sharedJapaneseNames = null,
) {
  const typeLabel = INSECT_TYPE_NAMES[type];
  const familyName = insect.family || INSECT_DEFAULT_FAMILIES[type];

  const plantUsage = getPlantUsage(insect);
  const unknownFlowerStage = hasFlowerVisitWithoutAdultStage(insect.hostPlantsDetailed);
  const nonfeeding = sourceNonfeedingMetaViewForInsect(insect, (plantName) =>
    resolvePlantMetaTarget?.(plantName) === plantName ? buildPlantPath(plantName, 'ja') : null);
  const substrateLabels = getSubstrateLabels(nonfeeding.remaining);
  const resourceTitle = resourceOnlyHeading(insect.hostPlantsDetailed);
  const hostPlantsArray = parseHostPlantNames(plantUsage.hostPlants.join('; '));
  const flowerPlantsArray = plantUsage.flowerPlants.map(normalizePlantName).filter(isValidPlantName);
  const collectionEntries = collectionMetaLinksForInsect(insect, plantDetailIndex, 'ja', (record) => {
    const target = resolvePlantMetaTarget?.(record.canonical) || resolvePlantMetaTarget?.(record.name);
    return target ? buildPlantPath(target, 'ja') : null;
  });
  const scientificName = insect.scientificName || '';
  const { name: scientificHeading, authority } = splitInsectScientificName(scientificName);
  const hasJapaneseName = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(insect.japaneseName);
  const citationEntries = buildInsectCitationEntries(insect);
  const citationSummaryHtml = renderCitationSummaryHtml(citationEntries);
  const citationListHtml = renderCitationListHtml(citationEntries);
  const imageUrl = resolveInsectImageUrl(insect);
  // ヒーロー画像のベース名（/images/resized/insects/<enc>.<w>.<format> → <enc>）。
  // レスポンシブ <picture> と preload の生成に使う。
  const insectImageBase = (() => {
    const m = /\/images\/resized\/insects\/(.+)\.(?:320|640|1024)\.(?:jpg|webp)$/.exec(imageUrl || '');
    return m ? m[1] : '';
  })();
  const heroPreloadHtml = insectImageBase
    ? buildHeroPreloadLink({ dir: 'insects', base: insectImageBase })
    : '';
  const photoAlt = `${insect.japaneseName}（${scientificName}）の写真`;

  const robotsContent = computeInsectRobotsContent(insect);
  const insectKeywordList = buildInsectKeywordList({ insect, familyName, typeLabel, hostPlants: hostPlantsArray });
  const { description: insectDescription, ogDescription: insectOgDescription } = buildInsectDescriptions({
    insect,
    familyName,
    hostPlants: hostPlantsArray,
    flowerPlantCount: flowerPlantsArray.length,
    unknownFlowerStage,
  });
  const enAlternateHtml = renderEnAlternate(
    `${BASE_ORIGIN}${buildEnglishInsectPath(insect, type)}`,
    Boolean(enSlugEntry),
  );

  const explorerSearchPath = buildExplorerSearchPath('insects', insect.japaneseName);
  const insectPageUrl = `${BASE_ORIGIN}${buildJapaneseInsectPath(insect, type)}`;
  const familyTitlePart = familyName ? `（${familyName}）` : '';
  // 同じ和名の別種（別ID）がいるときは、タイトルで見分けられるよう学名を添える
  const titleName = sharedJapaneseNames?.has(String(insect.japaneseName || '').trim()) && scientificName
    ? `${insect.japaneseName}（${scientificName}）`
    : insect.japaneseName;
  const insectTitle = hostPlantsArray.length > 0
    ? `${titleName}の食草・寄主植物・分類 - ${typeLabel}図鑑`
    : `${titleName}${familyTitlePart}の分類・生態 - ${typeLabel}図鑑`;
  const insectEntityId = `${insectPageUrl}#species`;
  const insectImageObject = imageUrl ? {
    '@type': 'ImageObject',
    url: `${BASE_ORIGIN}${imageUrl}`,
    caption: photoAlt,
    representativeOfPage: true,
  } : null;
  const insectStructuredData = buildInsectEntityData({
    insect,
    familyName,
    description: insectDescription,
    keywords: insectKeywordList.slice(0, 14),
    pageUrl: insectPageUrl,
    entityId: insectEntityId,
    imageObject: insectImageObject,
    citations: citationEntries.map((entry) => entry.plain),
  });
  // 植物の記録が多い種だけ、ページ自体の構造化データも付ける
  const insectWebPageData = hostPlantsArray.length + flowerPlantsArray.length >= 10
    ? buildWebPageData({
      url: insectPageUrl,
      title: insectTitle,
      description: insectDescription,
      entityId: insectEntityId,
      imageObject: insectImageObject,
    })
    : null;
  const insectBreadcrumbData = buildBreadcrumbData([
    { name: '昆虫植物図鑑', item: `${BASE_ORIGIN}/` },
    { name: typeLabel, item: `${BASE_ORIGIN}/moth/` },
    { name: insect.japaneseName, item: insectPageUrl },
  ]);
  const insectFaqItems = buildInsectFaqItems({
    name: insect.japaneseName,
    hostPlants: hostPlantsArray,
    hasCitations: citationEntries.length > 0,
    unknownFlowerStage,
  });
  const headHtml = renderProfileHead({
    robotsContent,
    title: insectTitle,
    description: insectDescription,
    keywords: insectKeywordList.join(','),
    ogDescription: insectOgDescription,
    pageUrl: insectPageUrl,
    enAlternateHtml,
    heroPreloadHtml,
    photoPath: imageUrl,
    photoAlt,
    webPageData: insectWebPageData,
    entityData: insectStructuredData,
    breadcrumbData: insectBreadcrumbData,
    faqData: buildFaqPageData(insectFaqItems),
  });

  return `<!DOCTYPE html>
<html lang="ja">
${headHtml}
<body>
${renderSiteHeader({ linkHref: explorerSearchPath, linkLabel: '図鑑で検索 →' })}

  <div class="meta-page">
    <nav class="breadcrumb" aria-label="breadcrumb">
      <ol>
        <li><a href="/">昆虫植物図鑑</a></li>
        <li><a href="/moth/">${typeLabel}</a></li>
        <li aria-current="page">${insect.japaneseName}</li>
      </ol>
    </nav>

    <header class="meta-header">
      <h1>${hasJapaneseName ? insect.japaneseName : formatScientificNameHTML(scientificHeading || insect.japaneseName)}</h1>
      ${hasJapaneseName ? `<h2>${formatScientificNameHTML(scientificName)}</h2>`
        : authority ? `<p class="sci-author">${escapeHtml(authority)}</p>` : ''}
    </header>
    
    <main class="meta-content">
      <section class="basic-info">
        <h3>基本情報</h3>
        <dl>
          ${hasJapaneseName ? `<dt>和名</dt><dd>${insect.japaneseName}</dd>` : ''}
          ${insect.alternativeNames && insect.alternativeNames.trim() ? `
          <dt>別名</dt>
          <dd>${insect.alternativeNames}</dd>` : ''}
          <dt>学名</dt>
          <dd>${formatScientificNameHTML(scientificName)}</dd>
          <dt>分類</dt>
          <dd>${familyName}</dd>
          <dt>種類</dt>
          <dd>${typeLabel}</dd>
          ${hostPlantsArray.length > 0 ? `
          <dt>食草・寄主植物の掲載項目</dt>
          <dd>${hostPlantsArray.length}項目</dd>` : ''}
          ${insect.emergenceTime && insect.emergenceTime !== '不明' ? `
          <dt>成虫出現時期</dt>
          <dd>${escapeHtml(insect.emergenceTime)}</dd>` : ''}
          ${citationSummaryHtml ? `
          <dt>出典</dt>
          <dd>${citationSummaryHtml}</dd>` : ''}
        </dl>
      </section>
      
      ${imageUrl ? `
      <section class="image-section">
        ${buildResponsivePictureHtml({ dir: 'insects', base: insectImageBase, alt: photoAlt, aboveFold: true })}
        <div class="image-caption">${insect.japaneseName}の生態写真</div>
      </section>` : ''}
      
      ${resourceTitle ? '' : `<section class="host-plants">
        <h3>食草・食樹</h3>
        ${hostPlantsArray.length > 0 ? `
        <p>${insect.japaneseName}の食草・寄主植物として記録された植物です。利用段階・部位が未記載の記録は推定していません：</p>
        <ul>
          ${renderPlantItems(hostPlantsArray, resolvePlantMetaTarget)}
        </ul>
        ${renderHostPlantGuideLinks()}` : `
        <p>食草情報は現在調査中です。</p>`}
      </section>`}
      ${flowerPlantsArray.length > 0 ? `
      <section class="flower-visits">
        <h3>${unknownFlowerStage ? '訪花' : '成虫の訪花'}記録（${flowerPlantsArray.length}項目）</h3>
        <p>${unknownFlowerStage ? '花の訪問記録です。虫態は原典で明示された場合だけ示します。' : '成虫による花の利用記録です。'}幼虫の食草を示すものではありません。</p>
        <ul>${renderPlantItems(flowerPlantsArray, resolvePlantMetaTarget)}</ul>
      </section>` : ''}
      ${renderCollectionMetaSection(collectionEntries, 'ja', 'insect')}
      ${substrateLabels.length ? `<section>
        <h3>${resourceTitle || 'その他の利用資源'}</h3>
        <ul>${substrateLabels.map(label => `<li>${escapeHtml(label)}</li>`).join('')}</ul>
      </section>` : ''}${renderNamedSubstrateMetaSection(nonfeeding.items, 'ja')}
      ${renderCoOccurringInsects(insect, type, hostPlantsArray, hostPlantsMap)}

      ${renderFaqSection(insectFaqItems)}

      <section class="description">
        <h3>詳細説明</h3>
        <p>${insect.japaneseName}（学名：${formatScientificNameHTML(scientificName)}）は${familyName}に分類される${typeLabel}の一種です。</p>
        ${hostPlantsArray.length > 0 ? `
        <p>本データベースには${hostPlantsArray.slice(0, 3).join('、')}${hostPlantsArray.length > 3 ? 'など' : ''}の利用記録が収録されています。収録件数は既知の寄主範囲全体や食性の狭さを示すものではありません。</p>` : ''}
        ${insect.remarks && insect.remarks.trim() ? `
        <h4>備考</h4>
        <p>${formatEnglishWordsInItalic(insect.remarks)}</p>` : ''}
        ${citationListHtml ? `
        <h4>出典</h4>
        ${citationListHtml}` : ''}
        <p>この種の詳細な生態情報や観察記録については、メインの図鑑ページでご確認ください。</p>
	      </section>
	      ${renderDetailAdSlot('広告')}
	    </main>
	    
	    <section class="navigation">
      <a href="/" class="back-link">図鑑トップへ</a>
      <a href="${escapeHtml(explorerSearchPath)}" class="detail-link">図鑑で検索</a>
    </section>
  </div>
  
  <script>
    // Progressive enhancement - SPA化が可能な場合のみ遷移
    (function() {
      // JavaScript有効時の拡張機能
      const detailLinks = document.querySelectorAll('a[href*="/${type}/"]');
      
      // 画像の遅延読み込み対応
      const img = document.querySelector('.image-section img');
      if (img) {
        img.addEventListener('load', function() {
          this.style.opacity = '1';
        });
        img.style.opacity = '0';
        img.style.transition = 'opacity 0.3s ease';
      }
      
      // 外部リンクの処理
      const externalLinks = document.querySelectorAll('a[href^="http"]');
      externalLinks.forEach(link => {
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
      });
    })();
  </script>
</body>
</html>`;
}
