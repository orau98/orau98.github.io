// 日本語の植物ページ（/meta/plant/{植物名}.html）。
import { formatFloraOccurrence } from '../../../../src/utils/floraOccurrences.js';
import { formatInsectScientificNameHTML as formatScientificNameHTML } from '../../../../src/utils/insectScientificName.js';
import {
  getPlantObservationGuide,
  PLANT_OBSERVATION_HEADING,
  PLANT_OBSERVATION_NOTE,
} from '../../../../src/utils/plantObservationGuides.js';
import { buildSourceLabel as buildPlantProfileSourceLabel } from '../../../../src/utils/plantProfileText.js';
import { buildPlantPath } from '../../../../src/utils/siteTaxonomy.js';
import { renderCollectionMetaSection } from '../../collectionMeta.mjs';
import { renderNamedSubstrateMetaSection } from '../../namedSubstrateMeta.mjs';
import { isIndexablePlantProfile } from '../../dataLiteBuilders.mjs';
import { uniqueInsects } from '../../plantUsage.mjs';
import { renderDetailAdSlot } from '../ads.mjs';
import { BASE_ORIGIN } from '../config.mjs';
import { buildRobotsContent, escapeHtml } from '../html.mjs';
import { buildPlantResizedImageUrl } from '../images.mjs';
import { buildBreadcrumbData, buildFaqPageData } from '../structuredData.mjs';
import { buildPlantCitationEntries, renderCitationListHtml } from './citations.mjs';
import { buildJapaneseInsectPath, getPlantDetailForMeta } from './dataLite.mjs';
import { renderEnAlternate } from './enAlternates.mjs';
import {
  buildExplorerSearchPath,
  buildWebPageData,
  renderFaqSection,
  renderProfileHead,
  renderSiteHeader,
} from './pageShell.mjs';
import { buildPlantPictureHtml, getPlantImageFilesForMeta } from './plantImages.mjs';
import { getPlantAliases, toSafePlantFileName } from './plantNames.mjs';
import { getPlantProfileTopicLabels, renderPlantProfileSections } from './plantProfile.mjs';
import { describePlantRelations } from './plantRelations.mjs';
import { buildPlantDescriptions, buildPlantFaqItems } from './plantText.mjs';

function computePlantRobotsContent({ insectCount, hasImage, hasIndexableProfile }) {
  // 関連昆虫が2種以上あればインデックス対象（ロングテールキーワードの機会確保）
  if (insectCount >= 2) {
    return buildRobotsContent(true);
  }
  // 画像がある場合もインデックス対象
  if (hasImage) {
    return buildRobotsContent(true);
  }
  // 食草関係や写真が無くても、原典確認済みで独自情報が十分な植物プロフィールは
  // 検索意図（形態・分布・類似種との見分け方）に応えられるため index へ。
  if (hasIndexableProfile) {
    return buildRobotsContent(true);
  }
  // 関連昆虫0-1種 + 画像なし は薄いページとして noindex
  return buildRobotsContent(false);
}

function renderObservationGuide(guide) {
  if (!guide) return '';
  return `
      <section class="description" data-plant-observation-guide>
        <h3>${PLANT_OBSERVATION_HEADING}</h3>
        <p>${PLANT_OBSERVATION_NOTE}</p>
        ${guide.sections.map(({ label, text, insects }) => `
        <h4>${escapeHtml(label)}</h4>
        <p>${escapeHtml(text)}</p>
        <ul>
          ${insects.map((insect) => `<li><a href="${escapeHtml(buildJapaneseInsectPath(insect))}">${escapeHtml(insect.japaneseName)}</a></li>`).join('')}
        </ul>`).join('')}
      </section>`;
}

function buildPlantEntityData({
  name,
  description,
  pageUrl,
  entityId,
  relations: { plantUseInsects, usageById },
  scientificName,
  imageObject,
  citations,
}) {
  const data = {
    '@context': 'https://schema.org',
    '@id': entityId,
    '@type': ['Plant', 'Species'],
    name,
    identifier: {
      '@type': 'PropertyValue',
      propertyID: 'plant_name',
      value: name,
    },
    description,
    url: pageUrl,
    inLanguage: 'ja',
    ...(plantUseInsects.length ? { hasEcologicalInteraction: plantUseInsects.map(insect => ({
      '@type': 'EcologicalInteraction',
      interactionType: [usageById.get(insect.id).host ? 'host plant association' : '', usageById.get(insect.id).flower ? 'flower visitation' : '', usageById.get(insect.id).deadLeaf ? 'dead leaf use' : ''].filter(Boolean),
      participantOrganism: {
        '@type': ['Animal', 'Species'],
        name: insect.japaneseName,
        scientificName: insect.scientificName,
      },
    })) } : {}),
    author: {
      '@type': 'Organization',
      name: '昆虫植物図鑑',
    },
    publisher: {
      '@type': 'Organization',
      name: '昆虫植物図鑑',
    },
  };
  if (scientificName) data.scientificName = scientificName;
  if (citations.length > 0) data.citation = citations;
  if (imageObject) data.image = imageObject;
  return data;
}

/** plantFamily は科名（例「バラ科」）。ページの識別子には含めず、本文の属性として表示する。 */
export function generatePlantHTML(displayPlantName, relatedInsects, plantImages, enSlug = null, plantFamily = '') {
  relatedInsects = uniqueInsects(relatedInsects);
  const plantDetail = getPlantDetailForMeta(displayPlantName);
  const hasRelatedInsects = relatedInsects.length > 0;
  const relations = describePlantRelations({ plantName: displayPlantName, relatedInsects, plantDetail });
  const { collectionEntries, hasCollection, hasSubstrate, substrateEntries = [], insectGroups, plantUseInsects, relationLabel, relationSummary } = relations;
  const hasOtherAssociation = hasCollection || hasSubstrate;

  const safeCanonicalName = toSafePlantFileName(displayPlantName);
  const plantAliases = getPlantAliases(displayPlantName);

  // 形態・分布プロフィールは画像・robots・メタ情報・本文で共通利用する。
  const plantProfiles = [plantDetail?.profile, ...(plantDetail?.additionalProfiles || [])]
    .filter(Boolean);
  const indexablePlantProfile = plantProfiles.find((profile) =>
    isIndexablePlantProfile(profile, plantDetail));
  const profileForMetadata = indexablePlantProfile || plantProfiles[0] || null;

  // この植物に関連する画像を探す（和名・別名・学名ベースのファイル名を許容）
  const plantImageFiles = getPlantImageFilesForMeta(displayPlantName, plantImages);
  const mainImageUrl = plantImageFiles.length > 0
    ? buildPlantResizedImageUrl(plantImageFiles[0])
    : '';
  const photoAlt = `${displayPlantName}の写真`;
  const robotsContent = computePlantRobotsContent({
    insectCount: relatedInsects.length,
    hasImage: plantImageFiles.length > 0,
    hasIndexableProfile: Boolean(indexablePlantProfile),
  });

  const observationGuide = getPlantObservationGuide(displayPlantName, relations.hostInsects);
  const citationEntries = buildPlantCitationEntries(relatedInsects, displayPlantName);
  const citationListHtml = renderCitationListHtml(citationEntries);

  // 『日本の野生植物』由来の形態・分布データを本文に描画（薄コンテンツ回避）
  const plantProfileHtml = renderPlantProfileSections(
    displayPlantName,
    plantDetail,
    plantFamily,
  );

  const floraOnly = plantDetail.floraOccurrences?.length > 0 && !hasRelatedInsects && !profileForMetadata;
  const descriptions = buildPlantDescriptions({
    name: displayPlantName,
    relatedInsects,
    relations,
    profile: profileForMetadata,
    plantDetail,
    plantFamily,
    floraOnly,
  });
  const plantDescription = observationGuide?.description || descriptions.description;
  const plantOgDescription = observationGuide?.description || descriptions.ogDescription;

  // 関連昆虫があるページは昆虫検索へ、プロフィール単独ページは植物検索へつなぎ、
  // 空の昆虫結果や静的一覧への行き止まりを避ける。
  const explorerSearchPath = buildExplorerSearchPath('insects', displayPlantName);
  const plantExplorerSearchPath = buildExplorerSearchPath('plants', displayPlantName);
  const plantActionPath = hasRelatedInsects ? explorerSearchPath : plantExplorerSearchPath;
  const plantHeaderActionLabel = hasRelatedInsects
    ? (hasOtherAssociation ? 'この植物に関わる昆虫を見る →' : 'この植物を利用する昆虫を見る →')
    : '図鑑でこの植物を探す →';
  const plantFooterActionLabel = hasRelatedInsects
    ? '関連昆虫を図鑑で見る'
    : '図鑑で植物を検索';
  const plantProfileTopicSummary = getPlantProfileTopicLabels(profileForMetadata || {})
    .slice(0, 3)
    .join('・') || (floraOnly ? '植物相調査の記録' : '特徴');
  const plantPageUrl = `${BASE_ORIGIN}${buildPlantPath(safeCanonicalName, 'ja')}`;
  const plantTitle = observationGuide?.title || (hasRelatedInsects
    ? `${displayPlantName}につく虫${relatedInsects.length}種｜${hasSubstrate ? '昆虫との関連記録と出典' : hasCollection ? '食草・採集記録と出典' : '食草記録と出典'}｜昆虫植物図鑑`
    : `${displayPlantName}の${plantProfileTopicSummary}｜植物プロフィール｜昆虫植物図鑑`);
  const plantKeywords = hasRelatedInsects
    ? `${displayPlantName},食草,植物,昆虫図鑑,生態系,${relatedInsects.slice(0, 5).map(i => i.japaneseName).join(',')}`
    : [
      displayPlantName,
      plantDetail.scientificName,
      plantFamily || plantDetail.familyName || plantDetail.family,
      '植物プロフィール',
      '特徴',
      '分布',
      '生育環境',
      '見分け方',
    ].filter(Boolean).join(',');
  const plantEntityId = `${plantPageUrl}#plant`;
  const plantImageObject = mainImageUrl ? {
    '@type': 'ImageObject',
    url: `${BASE_ORIGIN}${mainImageUrl}`,
    caption: photoAlt,
    representativeOfPage: true,
  } : null;
  const plantStructuredData = buildPlantEntityData({
    name: displayPlantName,
    description: hasRelatedInsects
      ? `${displayPlantName}の昆虫${hasOtherAssociation ? '関連' : '利用'}記録。${relationSummary}。`
      : plantDescription,
    pageUrl: plantPageUrl,
    entityId: plantEntityId,
    relations,
    // 昆虫の記録があるページでは昆虫の出典を、無いページではプロフィールの学名と出典を載せる
    scientificName: hasRelatedInsects
      ? ''
      : String(plantDetail.scientificName || profileForMetadata?.scientificName || '').trim(),
    imageObject: plantImageObject,
    citations: hasRelatedInsects
      ? citationEntries.map((entry) => entry.plain)
      : Array.from(new Set(plantProfiles.map((profile) => buildPlantProfileSourceLabel(profile)).filter(Boolean))),
  });
  const plantWebPageData = (
    relatedInsects.length >= 10 ||
    (!hasRelatedInsects && Boolean(indexablePlantProfile))
  )
    ? buildWebPageData({
      url: plantPageUrl,
      title: plantTitle,
      description: plantDescription,
      entityId: plantEntityId,
      imageObject: plantImageObject,
    })
    : null;
  const plantBreadcrumbData = buildBreadcrumbData([
    { name: '昆虫植物図鑑', item: `${BASE_ORIGIN}/` },
    { name: '植物', item: `${BASE_ORIGIN}/plant/` },
    { name: displayPlantName, item: plantPageUrl },
  ]);
  const plantFaqItems = buildPlantFaqItems({
    name: displayPlantName,
    relatedInsects,
    relations,
    hasCitations: citationEntries.length > 0,
  });
  const headHtml = renderProfileHead({
    robotsContent,
    title: plantTitle,
    description: plantDescription,
    keywords: plantKeywords,
    ogDescription: plantOgDescription,
    pageUrl: escapeHtml(plantPageUrl),
    enAlternateHtml: renderEnAlternate(`${BASE_ORIGIN}${buildPlantPath(safeCanonicalName, 'en')}`, Boolean(enSlug)),
    photoPath: mainImageUrl,
    photoAlt,
    webPageData: plantWebPageData,
    entityData: plantStructuredData,
    breadcrumbData: plantBreadcrumbData,
    faqData: buildFaqPageData(plantFaqItems),
  });

  return `<!DOCTYPE html>
<html lang="ja">
${headHtml}
<body>
${renderSiteHeader({ linkHref: plantActionPath, linkLabel: plantHeaderActionLabel })}

  <div class="meta-page">
    <nav class="breadcrumb" aria-label="breadcrumb">
      <ol>
        <li><a href="/">昆虫植物図鑑</a></li>
        <li><a href="/plant/">植物</a></li>
        <li aria-current="page">${displayPlantName}</li>
      </ol>
    </nav>

    <header class="meta-header">
      <h1>${displayPlantName}</h1>
      <h2>${hasRelatedInsects ? (hasSubstrate ? '植物と昆虫の関連情報' : '食草植物の詳細情報') : floraOnly ? plantProfileTopicSummary : `植物の${plantProfileTopicSummary}`}</h2>
    </header>

    ${hasRelatedInsects ? `
    <section class="quick-links">
      <h3>代表的な関連昆虫</h3>
      <ul>
        ${relatedInsects.slice(0, 3).map(insect => `
          <li><a href="${buildJapaneseInsectPath(insect)}">${insect.japaneseName}</a>（${insect.scientificName}）</li>
        `).join('')}
      </ul>
    </section>` : ''}
    
    <main class="meta-content">
      ${renderObservationGuide(observationGuide)}
      <section class="basic-info">
        <h3>基本情報</h3>
        <dl>
          <dt>植物名</dt>
          <dd>${displayPlantName}</dd>
          ${plantFamily ? `
          <dt>科名</dt>
          <dd>${plantFamily}</dd>
          ` : ''}
          ${plantAliases.length > 0 ? `
          <dt>別名</dt>
          <dd>${plantAliases.join('、')}</dd>
          ` : ''}
          ${hasRelatedInsects ? `<dt>${hasSubstrate ? '関連昆虫数' : '利用昆虫数'}</dt>
          <dd>${relatedInsects.length}種</dd>
          <dt>昆虫の種類</dt>
          <dd>
            ${insectGroups.map(({ label, insects }) => `${label}: ${insects.length}種`).join(', ')}${hasSubstrate ? '（植物利用記録の分類群内訳）' : ''}
          </dd>` : ''}
        </dl>
      </section>

      ${plantImageFiles.length > 0 ? `
      <section class="image-gallery">
        <h3>${displayPlantName}の写真</h3>
        <div class="gallery-container">
          ${plantImageFiles.map(img => `
            <div class="gallery-item">
              <a href="${buildPlantResizedImageUrl(img)}" target="_blank" title="画像を拡大表示">
                ${buildPlantPictureHtml(img, `${displayPlantName}の写真 - ${img.replace(/\.[^/.]+$/, '')}`)}
              </a>
              <div class="image-caption">${img.replace(/\.[^/.]+$/, '').replace(/_/g, ' ')}</div>
            </div>
          `).join('')}
        </div>
      </section>
      ` : ''}
      
      ${plantProfileHtml}
      ${plantDetail.floraOccurrences?.length ? `
      <section class="basic-info">
        <h3>植物相調査の記録</h3>
        <ul>${plantDetail.floraOccurrences.map(record =>
          `<li>${escapeHtml(formatFloraOccurrence(record))} <a href="${escapeHtml(record.url)}">${escapeHtml(record.citation)}</a>${record.supplementaryUrl ? ` <a href="${escapeHtml(record.supplementaryUrl)}">補足資料</a>` : ''}</li>`).join('')}</ul>
      </section>` : ''}
      ${hasRelatedInsects ? `
      <section class="description">
        <h3>${hasOtherAssociation ? '昆虫との関連記録' : '昆虫による利用記録'}</h3>
        <p>${displayPlantName}の${hasOtherAssociation ? '関連' : '利用'}記録として${relatedInsects.length}種を掲載しています。${relationSummary}。</p>
        <p>利用段階・部位が未記載の記録は推定していません。${hasCollection ? '採集記録は摂食を示しません。' : '掲載数は利用する昆虫の全種数を示すものではありません。'}${hasSubstrate ? '枯死木等の利用記録は摂食を示すものではありません。' : ''}</p>
        ${insectGroups.map(({ label, insects }) =>
          `<p><strong>${label}</strong>では${insects.length}種が確認されており、${insects.slice(0, 3).map(i => `<a href=\"${buildJapaneseInsectPath(i)}\">${i.japaneseName}</a>`).join('、')}${insects.length > 3 ? 'などが' : 'が'}この植物を利用しています。</p>`).join('')}
        ${citationListHtml ? `
        <h4>出典</h4>
        ${citationListHtml}` : ''}
      </section>` : `
      <section class="description plant-record-status">
        <h3>昆虫記録の掲載状況</h3>
        <p>当サイトの整理済み食草・寄主植物データでは、${escapeHtml(displayPlantName)}を利用する昆虫はまだ掲載していません。これは、この植物を利用する昆虫がいないことを示すものではありません。</p>
      </section>`}

      ${renderFaqSection(plantFaqItems)}
      
      ${plantUseInsects.length > 0 ? `<section class="related-insects"${hasOtherAssociation ? ' data-plant-relation="use"' : ''}>
        <h3>この植物を利用する昆虫（${plantUseInsects.length}種）</h3>
        ${insectGroups.map(({ label, insects }) => `
        <h4>${label}（${insects.length}種）</h4>
        <ul>
          ${insects.map(insect => `
          <li>
            <div class="insect-name">
              <a href="${buildJapaneseInsectPath(insect)}">${insect.japaneseName}</a>
            </div>
            <div class="insect-scientific">${formatScientificNameHTML(insect.scientificName)}</div>
            <div class="plant-use">${relationLabel(insect)}</div>
          </li>`).join('')}
        </ul>`).join('')}
	      </section>` : ''}
      ${renderCollectionMetaSection(collectionEntries, 'ja', 'plant')}
      ${renderNamedSubstrateMetaSection(substrateEntries, 'ja')}
	      ${renderDetailAdSlot('広告')}
	    </main>
	    
	    <section class="navigation">
      <a href="/" class="back-link">図鑑トップへ</a>
      <a href="${escapeHtml(plantActionPath)}" class="detail-link">${escapeHtml(plantFooterActionLabel)}</a>
    </section>
  </div>
  
  <script>
    // Progressive enhancement
    (function() {
      // 外部リンクの処理
      const externalLinks = document.querySelectorAll('a[href^="http"]');
      externalLinks.forEach(link => {
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
      });
      
      // 昆虫リンクのハイライト効果
      const insectLinks = document.querySelectorAll('.related-insects a');
      insectLinks.forEach(link => {
        link.addEventListener('mouseenter', function() {
          this.closest('li').style.backgroundColor = '#e8f5e8';
        });
        link.addEventListener('mouseleave', function() {
          this.closest('li').style.backgroundColor = '';
        });
      });
    })();
  </script>
</body>
</html>`;
}
