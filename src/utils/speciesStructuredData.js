import { isFlowerVisitRecord } from './flowerVisitPlants.js';
import { isCollectionPlantRecord } from './hostResource.js';
import { isSourceNonfeedingEvidence } from './sourceNonfeedingEvidence.js';
import { createSafeInsectFilename } from './image.js';
import { buildResizedImageUrl } from './imageSrcset.js';
import { getMappedScientificFilename } from './insectImageMappings.js';
import { buildInsectPath } from './insectSlug.js';
import { absUrl } from './origin.js';
import { buildPlantPath, getInsectSectionConfig } from './siteTaxonomy.js';

const property = (name, value) => ({ '@type': 'PropertyValue', name, value });
const taxon = (taxonRank, name) => ({ '@type': 'Taxon', name, taxonRank });

function breadcrumb(section, sectionPath, name, url) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: '昆虫植物図鑑', item: absUrl('/') },
      { '@type': 'ListItem', position: 2, name: section, item: absUrl(sectionPath) },
      { '@type': 'ListItem', position: 3, name, item: url },
    ],
  };
}

// 構造化データでは表示名を残す。詳細記録が非摂食・訪花だけのときは、旧形式の食草欄に戻らない。
function hostNamesForSchema({ hostPlantsDetailed, hostPlants }) {
  let names;
  if (Array.isArray(hostPlantsDetailed) && hostPlantsDetailed.length) {
    names = hostPlantsDetailed
      .filter((record) => !isSourceNonfeedingEvidence(record) && !isCollectionPlantRecord(record) && !isFlowerVisitRecord(record))
      .map((record) => record.displayName || record.name || record.plant);
  } else if (Array.isArray(hostPlants)) {
    names = hostPlants;
  } else if (typeof hostPlants === 'string') {
    names = hostPlants.split(/[、，,;；]/);
  } else {
    return [];
  }
  return [...new Set(names.map((name) => String(name || '').trim()).filter(Boolean))];
}

function insectImage(insect) {
  const filename = getMappedScientificFilename(insect.name || insect.japaneseName || '') ||
    insect.scientificFilename || createSafeInsectFilename(insect.scientificName);
  if (!filename) return null;
  return {
    '@type': 'ImageObject',
    url: absUrl(buildResizedImageUrl({ baseUrl: '/', folder: 'insects', filename, width: 1024, query: '' })),
    caption: `${insect.name}（${insect.scientificName}）の写真`,
    description: `${insect.name}の生態写真`,
  };
}

// 分類階級と説明文で使う科名の優先順位は、従来の分類群ごとの表記を保つ。
function insectTaxonomy(insect, { type, label, defaultFamilyName }) {
  const classification = insect.classification || {};
  const scientificGenus = insect.scientificName?.split(' ')[0] || 'unknown';
  const genus = classification.genus || scientificGenus;
  switch (type) {
    case 'moth':
    case 'butterfly': {
      const fallback = insect.family || `${label}科`;
      return {
        genus,
        subfamily: classification.subfamily || classification.familyJapanese || 'subfamily',
        family: classification.family || fallback,
        displayFamily: classification.familyJapanese || fallback,
        order: '鱗翅目',
      };
    }
    case 'beetle':
    case 'longhornbeetle':
      return {
        genus,
        subfamily: classification.subfamily || `${label}亜科`,
        family: classification.family || defaultFamilyName,
        order: '鞘翅目',
      };
    case 'barkbeetle':
      return {
        genus,
        subfamily: classification.subfamilyJapanese || classification.subfamily || 'キクイムシ亜科',
        family: classification.familyJapanese || classification.family || defaultFamilyName,
        order: 'コウチュウ目',
      };
    case 'leafbeetle':
      return { genus: scientificGenus, family: defaultFamilyName, order: '鞘翅目' };
    case 'aphid':
      return { genus, family: classification.familyJapanese || insect.family || defaultFamilyName, order: 'カメムシ目' };
  }
}

function hostInteraction(insectName, plant, hostLabel, isBarkBeetle) {
  return {
    '@type': 'EcologicalInteraction',
    interactionType: isBarkBeetle ? 'host plant association' : 'herbivory',
    participantOrganism: {
      '@type': ['Plant', 'Species'],
      name: plant,
      ...(isBarkBeetle ? {} : { taxonomicRank: 'species' }),
    },
    description: isBarkBeetle
      ? `${insectName}と${plant}の寄主植物関係`
      : `${insectName}が${plant}を${hostLabel}として利用`,
  };
}

function addLeafBeetleDetails(data, { name, emergenceTime, source }) {
  if (emergenceTime && emergenceTime !== '不明') {
    data.description += ` 成虫発生時期：${emergenceTime}`;
    data.additionalProperty.push(property('成虫発生時期', emergenceTime));
    data.lifeCycle = {
      '@type': 'BiologicalCycle',
      name: '成虫発生サイクル',
      description: `${name}の成虫は${emergenceTime}に発生します`,
    };
  }
  if (source) {
    data.citation = { '@type': 'CreativeWork', name: source, description: 'データの出典' };
  }
}

export function buildInsectStructuredData(insect, routeType = insect.type) {
  const { name, scientificName, id } = insect;
  const section = getInsectSectionConfig(routeType);
  const { type, label } = section;
  const { genus, subfamily, family, displayFamily = family, order } = insectTaxonomy(insect, section);
  const url = absUrl(buildInsectPath(insect, 'ja'));
  const isBarkBeetle = type === 'barkbeetle';
  const hostLabel = isBarkBeetle || type === 'aphid' ? '寄主植物' : '食草';
  const plants = hostNamesForSchema(insect);
  const examples = plants.slice(0, 3).join('、');
  const introduction = isBarkBeetle
    ? `${family}・${subfamily}に属する${label}です。`
    : `${displayFamily}に属する${label}の一種です。`;
  const hostDescription = !plants.length
    ? `${hostLabel}情報は現在調査中です。`
    : isBarkBeetle
      ? `文献で${examples}など${plants.length}件の寄主植物が登録されています。`
      : `主な${hostLabel}：${examples}など${plants.length}種の植物を利用します。`;

  const data = {
    '@context': 'https://schema.org',
    '@type': ['Animal', 'Species'],
    name,
    alternateName: [scientificName, name],
    scientificName,
    identifier: { '@type': 'PropertyValue', propertyID: 'species_id', value: id },
    classification: {
      '@type': 'Taxon',
      taxonRank: 'species',
      parentTaxon: [
        taxon('genus', genus),
        ...(subfamily ? [taxon('subfamily', subfamily)] : []),
        taxon('family', family),
        taxon('order', order),
      ],
    },
    description: `${name}（${scientificName}）は${introduction}${hostDescription}`,
    url,
    sameAs: url,
    inLanguage: 'ja',
    additionalProperty: [
      property('和名', name),
      property('学名', scientificName),
      property('分類', isBarkBeetle ? `${family} / ${subfamily}` : displayFamily),
      property(`${hostLabel}数`, plants.length),
    ],
  };

  if (type === 'leafbeetle') addLeafBeetleDetails(data, insect);
  const image = insectImage(insect);
  if (image) data.image = image;
  if (plants.length) {
    data.hasEcologicalInteraction = plants.map((plant) => hostInteraction(name, plant, hostLabel, isBarkBeetle));
  }
  data.breadcrumb = breadcrumb(isBarkBeetle ? label : '昆虫', '/moth/', name, url);
  return data;
}

export function buildPlantStructuredData(plant, relatedInsects) {
  const { name, scientificName, family } = plant;
  const url = absUrl(buildPlantPath(plant.canonicalName || name, 'ja'));
  const title = scientificName ? `${name}（${scientificName}）` : name;
  const introduction = family ? `は${family}に属する植物です。` : 'の詳細情報。';
  const examples = relatedInsects?.slice(0, 3).map((insect) => insect.name).join('、');
  const usage = relatedInsects?.length
    ? `この植物を食草とする昆虫：${examples}など${relatedInsects.length}種の昆虫が利用します。`
    : '';

  const data = {
    '@context': 'https://schema.org',
    '@type': ['Plant', 'Species'],
    name,
    alternateName: scientificName ? [scientificName, name] : [name],
    scientificName: scientificName || name,
    identifier: { '@type': 'PropertyValue', propertyID: 'plant_id', value: plant.id || encodeURIComponent(name) },
    classification: {
      '@type': 'Taxon',
      taxonRank: 'species',
      parentTaxon: [
        taxon('genus', plant.genus || scientificName?.split(' ')[0] || 'unknown'),
        taxon('family', family || '科'),
      ],
    },
    description: title + introduction + usage,
    url,
    sameAs: url,
    inLanguage: 'ja',
    additionalProperty: [
      property('和名', name),
      ...(scientificName ? [property('学名', scientificName)] : []),
      ...(family ? [property('科名', family)] : []),
      property('関連昆虫数', relatedInsects?.length || 0),
    ],
  };
  if (relatedInsects?.length) {
    data.hasEcologicalInteraction = relatedInsects.map((insect) => ({
      '@type': 'EcologicalInteraction',
      interactionType: 'herbivory',
      participantOrganism: {
        '@type': ['Animal', 'Species'],
        name: insect.name,
        scientificName: insect.scientificName,
        taxonomicRank: 'species',
      },
      description: `${insect.name}が${name}を食草として利用`,
    }));
  }
  data.breadcrumb = breadcrumb('植物', '/plant/', name, url);
  return data;
}
