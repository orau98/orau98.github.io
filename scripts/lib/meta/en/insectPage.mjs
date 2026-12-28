import { hasFlowerVisitWithoutAdultStage } from '../../../../src/utils/flowerVisitPlants.js';
// 英語の種ページ（/en/meta/{種別}/{学名}.html）。
import { hasReclassifiedNonPlantEvidence, resourceOnlyHeading } from '../../../../src/utils/hostResource.js';
import { getInsectSeasonText } from '../../../../src/utils/insectDetailNotes.js';
import {
  formatInsectScientificNameHTML,
  insectHeadingName,
  splitInsectScientificName,
} from '../../../../src/utils/insectScientificName.js';
import { buildInsectPath } from '../../../../src/utils/insectSlug.js';
import { buildPlantPath } from '../../../../src/utils/siteTaxonomy.js';
import { collectionMetaLinksForInsect, renderCollectionMetaSection } from '../../collectionMeta.mjs';
import { sourceNonfeedingMetaViewForInsect, renderNamedSubstrateMetaSection } from '../../namedSubstrateMeta.mjs';
import { cleanString, normalizePlantNameLite } from '../../dataLiteBuilders.mjs';
import {
  buildJapaneseReferenceLabel,
  EN_SITE_NAME,
  ENGLISH_NAMING_NOTICE,
  getPrimaryEnglishName,
} from '../../englishNaming.mjs';
import { getPlantUsage, getSubstrateLabels } from '../../plantUsage.mjs';
import { renderDetailAdSlot } from '../ads.mjs';
import { BASE_ORIGIN } from '../config.mjs';
import { buildRobotsContent, escapeHtml } from '../html.mjs';
import { resolveInsectImageUrl } from '../images.mjs';
import { buildBreadcrumbData } from '../structuredData.mjs';
import { renderHostPlantGuideLinks, renderProfileHead, renderSiteHeader } from './pageShell.mjs';
import { buildPlantDisplay, buildPlantListItems, normalizePlantDetail } from './plantRecords.mjs';
import { SECTION_CONFIGS } from './sections.mjs';
import { sitePathExists } from './siteFiles.mjs';

function resolveJapaneseInsectMetaPath(insect, preferredRouteSegment) {
  const insectId = cleanString(insect.id);
  if (!insectId) return '';
  const routeSegments = [
    preferredRouteSegment,
    ...SECTION_CONFIGS.map((section) => section.routeSegment),
  ].filter(Boolean);
  const candidates = Array.from(new Set(routeSegments))
    .map((routeSegment) => `/meta/${routeSegment}/${encodeURIComponent(insectId)}.html`);
  for (const candidate of candidates) {
    if (sitePathExists(candidate)) return candidate;
  }
  return '';
}

function normalizeInsectFamilyLabels(insect) {
  const classification = insect?.classification || {};
  return {
    familyLatin: cleanString(classification.family || insect.familyLatin || ''),
    familyJapanese: cleanString(classification.familyJapanese || insect.familyJapanese || insect.family || ''),
  };
}

function normalizedTextLength(value) {
  return String(value || '').replace(/\s+/g, '').length;
}

function computeInsectRobotsContent({ hostPlantsArray, imageUrl, insect, seasonText }) {
  const hasHostPlants = hostPlantsArray.length > 0;
  const hasImage = Boolean(imageUrl);
  const hasEmergence = Boolean(seasonText);
  const hasRichNotes = normalizedTextLength(insect?.notes || insect?.remarks) >= 80;
  // Preserve the index eligibility of source-backed records that have only
  // changed role from host plant to other resource; do not broadly index
  // previously nonindexable species with historical substrate-only records.
  const hasReclassifiedResource = hasReclassifiedNonPlantEvidence(insect?.hostPlantsDetailed);
  return buildRobotsContent(hasHostPlants || hasReclassifiedResource || hasImage || hasEmergence || hasRichNotes);
}

export function buildEnglishInsectPage({
  insect,
  section,
  plantRecords,
  plantDetails,
  aliasToCanonical,
}) {
  const scientificName = cleanString(insect.scientificName);
  const { name: scientificHeading, authority } = splitInsectScientificName(scientificName);
  const japaneseName = insectHeadingName(insect.name || insect.japaneseName, scientificName);
  const primaryName = getPrimaryEnglishName({
    scientificName: scientificHeading,
    japaneseName,
    fallback: insect.id || 'Unknown species',
  });
  const hasJapaneseName = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(japaneseName);
  const japaneseReference = hasJapaneseName ? buildJapaneseReferenceLabel(japaneseName) : '';
  const familyLabels = normalizeInsectFamilyLabels(insect);
  const imageUrl = resolveInsectImageUrl(insect);
  const photoAlt = `${primaryName} photograph`;
  const plantUsage = getPlantUsage(insect, (value) => normalizePlantNameLite(cleanString(value)));
  const unknownFlowerStage = hasFlowerVisitWithoutAdultStage(insect.hostPlantsDetailed);
  const hostPlantsArray = plantUsage.hostPlants;
  const nonfeeding = sourceNonfeedingMetaViewForInsect(insect, (plantName) =>
    plantRecords.has(plantName) ? buildPlantPath(plantName, 'en') : null);
  const substrateLabels = getSubstrateLabels(nonfeeding.remaining, 'en');
  const resourceTitle = resourceOnlyHeading(insect.hostPlantsDetailed, true);
  const flowerPlantItems = buildPlantListItems(plantUsage.flowerPlants, plantRecords, plantDetails, aliasToCanonical);
  const collectionPlantItems = collectionMetaLinksForInsect(insect, plantDetails, 'en', (item) =>
    plantRecords.has(item.canonical) ? buildPlantPath(item.canonical, 'en') : null).map((item) => ({
    ...item, sourceName: item.name,
    name: buildPlantDisplay(normalizePlantDetail(item.canonical, plantDetails), item.canonical).primaryName,
  }));
  const hostPlantItems = buildPlantListItems(
    hostPlantsArray,
    plantRecords,
    plantDetails,
    aliasToCanonical,
  );
  const japaneseMetaPath = resolveJapaneseInsectMetaPath(insect, section.routeSegment);
  const cleanInsect = { ...insect, type: section.type };
  const japanesePagePath = japaneseMetaPath ? buildInsectPath(cleanInsect, 'ja') : '';
  const englishPagePath = buildInsectPath(cleanInsect, 'en');
  const japaneseNavigationPath = japanesePagePath || '/moth/';
  const canonicalUrl = `${BASE_ORIGIN}${englishPagePath}`;
  const seasonText = getInsectSeasonText(insect);
  const description = [
    japaneseReference,
    `${primaryName} is listed here as a ${section.singularLabel.toLowerCase()} from Japan.`,
    flowerPlantItems.length > 0 ? `${unknownFlowerStage ? 'Flower visits' : 'Adult flower visits'}: ${flowerPlantItems.length} plant entries, counted separately from host records.` : '',
    hostPlantItems.length > 0
      ? `Recorded host plants: ${hostPlantItems
          .slice(0, 3)
          .map((item) => item.primaryName)
          .join(', ')}${hostPlantItems.length > 3 ? ` and ${hostPlantItems.length - 3} more` : ''}.`
      : 'Host plant information is currently limited on this page.',
  ]
    .filter(Boolean)
    .join(' ');
  const robotsContent = computeInsectRobotsContent({
    // 採集のみが掲載された既存種ページも、食草と誤表示することなく以前のrobots判定を保つ。
    hostPlantsArray: [...hostPlantsArray, ...plantUsage.flowerPlants, ...(plantUsage.collectionPlants || [])],
    imageUrl, insect, seasonText,
  });
  const title = `${primaryName} | ${section.singularLabel} profile from Japan`;
  const summaryParagraphs = [
    `${primaryName} is documented here as a ${section.singularLabel.toLowerCase()} associated with plants recorded in Japan.`,
    scientificName
      ? 'The scientific name is used as the primary identifier because a stable English common name is not always available for Japanese taxa.'
      : ENGLISH_NAMING_NOTICE,
  ];
  if (familyLabels.familyLatin || familyLabels.familyJapanese) {
    summaryParagraphs.push(
      `Family: ${familyLabels.familyLatin || familyLabels.familyJapanese}${
        familyLabels.familyLatin && familyLabels.familyJapanese
          ? ` (${familyLabels.familyJapanese})`
          : ''
      }.`,
    );
  }
  if (seasonText && seasonText !== '不明') {
    summaryParagraphs.push(`Adult season in the source dataset: ${seasonText}.`);
  }
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': ['Animal', 'Species'],
    name: primaryName,
    alternateName: [japaneseName, scientificName].filter(Boolean),
    scientificName: scientificName || undefined,
    description,
    url: canonicalUrl,
    inLanguage: 'en',
    image: imageUrl ? `${BASE_ORIGIN}${imageUrl}` : undefined,
    classification: {
      '@type': 'Taxon',
      taxonRank: 'species',
      parentTaxon: familyLabels.familyLatin || familyLabels.familyJapanese
        ? {
            '@type': 'Taxon',
            name: familyLabels.familyLatin || familyLabels.familyJapanese,
            alternateName:
              familyLabels.familyLatin && familyLabels.familyJapanese
                ? familyLabels.familyJapanese
                : undefined,
            taxonRank: 'family',
          }
        : undefined,
    },
  };
  const breadcrumbData = buildBreadcrumbData([
    { name: EN_SITE_NAME, item: `${BASE_ORIGIN}/en/` },
    { name: section.pluralLabel, item: `${BASE_ORIGIN}/en/moth/` },
    { name: primaryName, item: canonicalUrl },
  ]);
  const headHtml = renderProfileHead({
    robotsContent,
    title,
    description,
    keywords: [
      primaryName,
      scientificName,
      japaneseName,
      section.singularLabel,
      familyLabels.familyLatin || familyLabels.familyJapanese,
    ].filter(Boolean).join(', '),
    englishPagePath,
    japanesePagePath,
    photoPath: imageUrl,
    photoAlt,
    structuredData: [structuredData, breadcrumbData],
  });

  return `<!DOCTYPE html>
<html lang="en">
${headHtml}
<body>
${renderSiteHeader({ linkHref: japaneseNavigationPath, linkLabel: 'Japanese page' })}

  <div class="meta-page">
    <nav class="breadcrumb" aria-label="breadcrumb">
      <ol>
        <li><a href="/en/">${escapeHtml(EN_SITE_NAME)}</a></li>
        <li><a href="/en/moth/">${escapeHtml(section.pluralLabel)}</a></li>
        <li aria-current="page">${escapeHtml(primaryName)}</li>
      </ol>
    </nav>

    <header class="meta-header">
      <h1>${escapeHtml(primaryName)}</h1>
      ${authority ? `<p class="sci-author">${escapeHtml(authority)}</p>` : ''}
      ${japaneseReference ? `<p class="meta-note">${escapeHtml(japaneseReference)}</p>` : ''}
      <p class="meta-note">${escapeHtml(ENGLISH_NAMING_NOTICE)}</p>
    </header>

    <main class="meta-content">
      <section class="basic-info">
        <h3>Overview</h3>
        <dl>
          ${scientificName ? `<dt>Scientific name</dt><dd>${formatInsectScientificNameHTML(scientificName)}</dd>` : ''}
          ${hasJapaneseName ? `<dt>Japanese name</dt><dd>${escapeHtml(japaneseName)}</dd>` : ''}
          <dt>Group</dt>
          <dd>${escapeHtml(section.singularLabel)}</dd>
          ${(familyLabels.familyLatin || familyLabels.familyJapanese)
            ? `<dt>Family</dt><dd>${escapeHtml(familyLabels.familyLatin || familyLabels.familyJapanese)}${
                familyLabels.familyLatin && familyLabels.familyJapanese
                  ? ` <span class="meta-note">(${escapeHtml(familyLabels.familyJapanese)})</span>`
                  : ''
              }</dd>`
            : ''}
          <dt>Recorded host plants</dt>
          <dd>${hostPlantItems.length} plant entries (including collective names)</dd>
          ${seasonText && seasonText !== '不明' ? `<dt>Adult season</dt><dd>${escapeHtml(seasonText)}</dd>` : ''}
        </dl>
      </section>

      ${imageUrl ? `
      <section class="image-section">
        <img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(photoAlt)}" loading="eager">
        <div class="image-caption">${escapeHtml(primaryName)}</div>
      </section>` : ''}

      <section class="description">
        <h3>Summary</h3>
        ${summaryParagraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('\n        ')}
      </section>

      ${resourceTitle ? '' : `<section class="host-plants">
        <h3>Recorded host plants</h3>
        <p>Life stage and plant part are not inferred when absent from the source. ${unknownFlowerStage ? 'Flower visits' : 'Adult flower visits'} are listed separately.</p>
        ${hostPlantItems.length > 0 ? `
        <ul>
          ${hostPlantItems.map((item) => `<li>
            ${item.href ? `<a href="${escapeHtml(item.href)}">${escapeHtml(item.primaryName)}</a>` : escapeHtml(item.primaryName)}
            ${item.scientificName && item.primaryName !== item.scientificName ? `<div class="insect-scientific">${formatInsectScientificNameHTML(item.scientificName)}</div>` : ''}
            ${item.japaneseReference ? `<div class="meta-note">${escapeHtml(item.japaneseReference)}</div>` : ''}
          </li>`).join('\n          ')}
        </ul>` : `
        <p>Host plant information is currently limited in the source dataset for this entry.</p>`}
      </section>`}

      ${flowerPlantItems.length > 0 ? `
      <section class="flower-visits">
        <h3>${unknownFlowerStage ? 'Flower visits' : 'Adult flower visits'} (${flowerPlantItems.length} plant entries)</h3>
        <p>These records do not establish larval host use.</p>
        <ul>${flowerPlantItems.map((item) => `<li>${item.href ? `<a href="${escapeHtml(item.href)}">${escapeHtml(item.primaryName)}</a>` : escapeHtml(item.primaryName)}${item.japaneseReference ? ` <span class="meta-note">${escapeHtml(item.japaneseReference)}</span>` : ''}</li>`).join('')}</ul>
      </section>` : ''}
      ${renderCollectionMetaSection(collectionPlantItems, 'en', 'insect')}
      ${substrateLabels.length ? `<section>
        <h3>${resourceTitle || 'Other resources used'}</h3>
        <ul>${substrateLabels.map(label => `<li>${escapeHtml(label)}</li>`).join('')}</ul>
      </section>` : ''}${renderNamedSubstrateMetaSection(nonfeeding.items, 'en')}
      ${renderHostPlantGuideLinks()}

      ${cleanString(insect.notes || insect.remarks) ? `
      <section class="description">
        <h3>Original source note</h3>
        <p>${escapeHtml(cleanString(insect.notes || insect.remarks))}</p>
      </section>` : ''}
      ${renderDetailAdSlot('Advertisement')}
    </main>

    <section class="navigation">
      <a href="/en/moth/" class="back-link">Browse ${escapeHtml(section.pluralLabel)}</a>
      <a href="${escapeHtml(japaneseNavigationPath)}" class="detail-link">Open Japanese page</a>
    </section>
  </div>
</body>
</html>`;
}
