// 英語の植物ページ（/en/meta/plant/{学名}.html）。
import { formatFloraOccurrence } from '../../../../src/utils/floraOccurrences.js';
import { formatInsectScientificNameHTML } from '../../../../src/utils/insectScientificName.js';
import { splitPlantScientificTypography } from '../../../../src/utils/plantScientificTypography.js';
import { buildPlantPath } from '../../../../src/utils/siteTaxonomy.js';
import { collectionMetaRecordsForPlant, renderCollectionMetaSection } from '../../collectionMeta.mjs';
import { namedSubstrateMetaRecordsForPlant, renderNamedSubstrateMetaSection } from '../../namedSubstrateMeta.mjs';
import { cleanString, normalizePlantNameLite } from '../../dataLiteBuilders.mjs';
import {
  buildJapaneseReferenceLabel,
  EN_SITE_NAME,
  EN_TYPE_LABELS,
  EN_TYPE_PLURALS,
  ENGLISH_NAMING_NOTICE,
  getPrimaryEnglishName,
} from '../../englishNaming.mjs';
import { getPlantInsectUsage } from '../../plantUsage.mjs';
import { renderDetailAdSlot } from '../ads.mjs';
import { BASE_ORIGIN } from '../config.mjs';
import { buildRobotsContent, escapeHtml } from '../html.mjs';
import { buildPlantResizedImageUrl } from '../images.mjs';
import { toSafePlantFileName } from '../ja/plantNames.mjs';
import { renderHostPlantGuideLinks, renderProfileHead, renderSiteHeader } from './pageShell.mjs';
import { buildPlantDisplay } from './plantRecords.mjs';
import { sitePathExists } from './siteFiles.mjs';

function formatScientificNameHTML(scientificName = '') {
  const trimmed = String(scientificName || '').trim();
  if (!trimmed) return '';
  const plantParts = splitPlantScientificTypography(trimmed);
  if (plantParts) return plantParts.map(part => part.italic ? `<em>${escapeHtml(part.text)}</em>` : escapeHtml(part.text)).join('');
  const authorMatch = trimmed.match(/^(.+?)\s*(\([^)]+\))?\s*$/);
  if (authorMatch) {
    const nameWithoutAuthor = authorMatch[1].trim();
    const authorInfo = authorMatch[2] || '';
    const gss = nameWithoutAuthor.match(/^([A-Z][a-z]+)\s+\(([A-Z][a-z]+)\)\s+([a-z-]+)(\s+.*)?$/);
    if (gss) {
      const genus = escapeHtml(gss[1]);
      const subgenus = escapeHtml(gss[2]);
      const species = escapeHtml(gss[3]);
      const extraInfo = escapeHtml((gss[4] || '').trim());
      const author = escapeHtml(authorInfo);
      return `<em>${genus}</em> (<em>${subgenus}</em>) <em>${species}</em>${extraInfo ? ` ${extraInfo}` : ''}${author ? ` ${author}` : ''}`;
    }
    const nameParts = nameWithoutAuthor.split(/\s+/);
    if (nameParts.length >= 2) {
      const binomial = escapeHtml(`${nameParts[0]} ${nameParts[1]}`);
      const extraInfo = escapeHtml(nameParts.slice(2).join(' '));
      const author = escapeHtml(authorInfo);
      return `<em>${binomial}</em>${extraInfo ? ` ${extraInfo}` : ''}${author ? ` ${author}` : ''}`;
    }
  }
  return `<em>${escapeHtml(trimmed)}</em>`;
}

function buildPlantPictureHtml(file, altText) {
  const fileUrl = buildPlantResizedImageUrl(file);
  const fallback = escapeHtml(fileUrl);

  return `<img
                    src="${fallback}"
                    alt="${escapeHtml(altText)}"
                    loading="lazy"
                    decoding="async"
                  >`;
}

function resolveJapanesePlantMetaPath(canonicalName, detail) {
  const display = buildPlantDisplay(detail, canonicalName);
  const candidates = [
    canonicalName,
    display.japaneseName,
    display.familyJapanese && display.japaneseName
      ? `${display.japaneseName}(${display.familyJapanese})`
      : '',
    ...(Array.isArray(display.aliases) ? display.aliases : []),
  ]
    .map((name) => cleanString(name))
    .filter(Boolean)
    .map((name) => `/meta/plant/${encodeURIComponent(toSafePlantFileName(name))}.html`);

  for (const candidate of Array.from(new Set(candidates))) {
    if (sitePathExists(candidate)) return candidate;
  }
  return '';
}

function computePlantRobotsContent({ relatedInsects, plantImageFiles }) {
  const insectCount = Array.isArray(relatedInsects) ? relatedInsects.length : 0;
  const hasImage = Array.isArray(plantImageFiles) && plantImageFiles.length > 0;
  // 関連昆虫2種以上 or 画像あり でインデックス対象
  return buildRobotsContent(insectCount >= 2 || hasImage);
}

export function buildEnglishPlantPage({
  canonicalName,
  detail,
  relatedInsects,
  plantImageFiles,
  insectEntriesById,
}) {
  const display = buildPlantDisplay(detail, canonicalName);
  const normalizeUsageName = (name) => {
    const normalized = normalizePlantNameLite(name);
    return detail.aliases?.includes(normalized) ? canonicalName : normalized;
  };
  const usageById = new Map(relatedInsects.map((insect) => [
    insect.id, getPlantInsectUsage(insect, canonicalName, normalizeUsageName),
  ]));
  const collectedIds = new Set();
  const collectionItems = relatedInsects.flatMap((insect) => {
    const records = collectionMetaRecordsForPlant(insect, canonicalName, detail, normalizeUsageName);
    if (!records.length) return [];
    collectedIds.add(insect.id);
    const entry = insectEntriesById.get(insect.id);
    const sourceName = cleanString(insect.name || insect.japaneseName);
    return [{
      name: getPrimaryEnglishName({ scientificName: insect.scientificName, japaneseName: sourceName, fallback: insect.id }),
      href: entry?.cleanHref || null, sourceName, records,
    }];
  });
  const substrateIds = new Set();
  const substrateItems = relatedInsects.flatMap((insect) => {
    const records = namedSubstrateMetaRecordsForPlant(insect, canonicalName, normalizePlantNameLite);
    if (!records.length) return [];
    substrateIds.add(insect.id);
    const sourceName = cleanString(insect.name || insect.japaneseName);
    return [{ name: getPrimaryEnglishName({ scientificName: insect.scientificName, japaneseName: sourceName, fallback: insect.id }),
      href: insectEntriesById.get(insect.id)?.cleanHref || null, sourceName, records }];
  });
  const hasOtherAssociation = collectionItems.length || substrateItems.length;
  const plantUseInsects = relatedInsects.filter((insect) => {
    const usage = usageById.get(insect.id);
    return (!collectedIds.has(insect.id) && !substrateIds.has(insect.id)) || usage.host || usage.flower || usage.deadLeaf;
  });
  const japaneseMetaPath = resolveJapanesePlantMetaPath(canonicalName, detail);
  const japanesePagePath = japaneseMetaPath ? buildPlantPath(canonicalName, 'ja') : '';
  const englishPagePath = buildPlantPath(canonicalName, 'en');
  const japaneseNavigationPath = japanesePagePath || '/plant/';
  const canonicalUrl = `${BASE_ORIGIN}${englishPagePath}`;
  const robotsContent = computePlantRobotsContent({ relatedInsects, plantImageFiles });
  const mainImageUrl = plantImageFiles.length > 0
    ? buildPlantResizedImageUrl(plantImageFiles[0])
    : '';
  const photoAlt = `${display.primaryName} photograph`;
  const floraOnly = detail.floraOccurrences?.length > 0 && relatedInsects.length === 0;
  const title = `${display.primaryName} | ${floraOnly ? 'Flora records from Japan'
    : hasOtherAssociation ? 'Plant profile from Japan' : 'Host plant profile from Japan'}`;
  const description = [
    display.japaneseReference,
    floraOnly ? `Flora surveys recorded ${display.primaryName} in Japan.` : `${display.primaryName} is documented here as a plant associated with ${relatedInsects.length} insect records from Japan.`,
    display.scientificName
      ? 'Scientific names are used as the primary identifier on English pages.'
      : ENGLISH_NAMING_NOTICE,
  ]
    .filter(Boolean)
    .join(' ');
  const grouped = Object.entries(
    plantUseInsects.reduce((acc, insect) => {
      const type = cleanString(insect.type) || 'moth';
      if (!acc[type]) acc[type] = [];
      acc[type].push(insect);
      return acc;
    }, {}),
  ).sort((a, b) => String(a[0]).localeCompare(String(b[0]), 'en'));
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': ['Plant', 'Species'],
    name: display.primaryName,
    alternateName: [display.japaneseName, display.scientificName].filter(Boolean),
    description,
    url: canonicalUrl,
    image: mainImageUrl ? `${BASE_ORIGIN}${mainImageUrl}` : undefined,
    inLanguage: 'en',
  };
  const headHtml = renderProfileHead({
    robotsContent,
    title,
    description,
    keywords: [
      display.primaryName,
      display.scientificName,
      display.japaneseName,
      display.familyLatin,
      display.familyJapanese,
      'host plant',
    ].filter(Boolean).join(', '),
    englishPagePath,
    japanesePagePath,
    photoPath: mainImageUrl,
    photoAlt,
    structuredData: [structuredData],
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
        <li><a href="/en/plant/">Plants</a></li>
        <li aria-current="page">${escapeHtml(display.primaryName)}</li>
      </ol>
    </nav>

    <header class="meta-header">
      <h1>${display.primaryName === display.scientificName && splitPlantScientificTypography(display.primaryName) ? formatScientificNameHTML(display.primaryName) : escapeHtml(display.primaryName)}</h1>
      ${display.scientificName && display.scientificName !== display.primaryName ? `<h2>${formatScientificNameHTML(display.scientificName)}</h2>` : ''}
      ${display.japaneseReference ? `<p class="meta-note">${escapeHtml(display.japaneseReference)}</p>` : ''}
      <p class="meta-note">${escapeHtml(ENGLISH_NAMING_NOTICE)}</p>
    </header>

    <main class="meta-content">
      <section class="basic-info">
        <h3>Overview</h3>
        <dl>
          ${display.scientificName ? `<dt>Scientific name</dt><dd>${formatScientificNameHTML(display.scientificName)}</dd>` : ''}
          ${display.japaneseName ? `<dt>Japanese name</dt><dd>${escapeHtml(display.japaneseName)}</dd>` : ''}
          ${display.familyLatin || display.familyJapanese ? `<dt>Family</dt><dd>${escapeHtml(display.familyLatin || display.familyJapanese)}${display.familyLatin && display.familyJapanese ? ` <span class="meta-note">(${escapeHtml(display.familyJapanese)})</span>` : ''}</dd>` : ''}
          ${display.orderLatin || display.orderJapanese ? `<dt>Order</dt><dd>${escapeHtml(display.orderLatin || display.orderJapanese)}${display.orderLatin && display.orderJapanese ? ` <span class="meta-note">(${escapeHtml(display.orderJapanese)})</span>` : ''}</dd>` : ''}
          ${display.genus ? `<dt>Genus</dt><dd>${escapeHtml(display.genus)}</dd>` : ''}
          <dt>Recorded insect associations</dt>
          <dd>${relatedInsects.length}</dd>
        </dl>
      </section>

      ${detail.floraOccurrences?.length ? `
      <section class="basic-info">
        <h3>Flora survey records</h3>
        <ul>${detail.floraOccurrences.map(record =>
          `<li>${escapeHtml(formatFloraOccurrence(record, 'en'))} <a href="${escapeHtml(record.url)}">${escapeHtml(record.citation)}</a>${record.supplementaryUrl ? ` <a href="${escapeHtml(record.supplementaryUrl)}">Additional source</a>` : ''}</li>`).join('')}</ul>
      </section>` : ''}

      ${plantImageFiles.length > 0 ? `
      <section class="image-gallery">
        <h3>Images</h3>
        <div class="gallery-container">
          ${plantImageFiles.slice(0, 6).map((file) => `
            <div class="gallery-item">
              <a href="${buildPlantResizedImageUrl(file)}" target="_blank" rel="noopener noreferrer">
                ${buildPlantPictureHtml(file, photoAlt)}
              </a>
            </div>`).join('')}
        </div>
      </section>` : ''}

      <section class="description">
        <h3>Summary</h3>
        <p>${escapeHtml(floraOnly ? `Published flora survey records for ${display.primaryName} are listed above.` : `${display.primaryName} is listed here as a plant associated with insect records from Japan.`)}</p>
        <p>${escapeHtml(ENGLISH_NAMING_NOTICE)}</p>
      </section>

      ${renderHostPlantGuideLinks()}

      ${grouped.length || !hasOtherAssociation ? `<section class="related-insects"${hasOtherAssociation ? ' data-plant-relation="use"' : ''}>
        <h3>Associated insects</h3>
        ${grouped.map(([type, insects]) => {
          const label = EN_TYPE_PLURALS[type] || EN_TYPE_LABELS[type] || 'Insects';
          return `<h4>${escapeHtml(label)} (${insects.length})</h4>
          <ul>
            ${insects.map((insect) => {
              const entry = insectEntriesById.get(insect.id);
              const primaryName = getPrimaryEnglishName({
                scientificName: insect.scientificName,
                japaneseName: insect.name || insect.japaneseName,
                fallback: insect.id,
              });
              const japaneseReference = buildJapaneseReferenceLabel(insect.name || insect.japaneseName);
              const href = entry ? entry.cleanHref : null;
              const usage = usageById.get(insect.id);
              const usageLabel = [usage.host && 'Host plant', usage.flower && 'Flower visits',
                usage.deadLeaf && 'Uses dead leaves'].filter(Boolean).join(' / ');
              return `<li>
                <div class="insect-name">${href ? `<a href="${escapeHtml(href)}">${escapeHtml(primaryName)}</a>` : escapeHtml(primaryName)}</div>
                ${insect.scientificName && insect.scientificName !== primaryName ? `<div class="insect-scientific">${formatInsectScientificNameHTML(insect.scientificName)}</div>` : ''}
                ${japaneseReference ? `<div class="meta-note">${escapeHtml(japaneseReference)}</div>` : ''}
                ${usageLabel ? `<div class="plant-use">${escapeHtml(usageLabel)}</div>` : ''}
              </li>`;
            }).join('\n            ')}
          </ul>`;
        }).join('\n        ')}
      </section>` : ''}
      ${renderCollectionMetaSection(collectionItems, 'en', 'plant')}
      ${renderNamedSubstrateMetaSection(substrateItems, 'en')}
      ${renderDetailAdSlot('Advertisement')}
    </main>

    <section class="navigation">
      <a href="/en/plant/" class="back-link">Browse Plants</a>
      <a href="${escapeHtml(japaneseNavigationPath)}" class="detail-link">Open Japanese page</a>
    </section>
  </div>
</body>
</html>`;
}
