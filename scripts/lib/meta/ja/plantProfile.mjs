// 植物ページの「植物の特徴」欄と、プロフィールから作る説明文。
import { formatCitationAuthorYear, getBibliographyEntry } from '../../../../src/utils/bibliography.js';
import { plantProfileReferences } from '../../../../src/utils/plantProfileText.js';
import { buildPlantProfileFacts, plantProfilePresentation } from '../../../../src/utils/plantProfileFacts.js';
import { buildPlantPath } from '../../../../src/utils/siteTaxonomy.js';
import { escapeHtml } from '../html.mjs';

// 植物メタページ本文に「植物の特徴」セクションを描画する。
// data-lite に実データ（detail.profile）がある植物のみ出力し、
// 各ページの独自テキスト量を増やして薄コンテンツによるインデックス未登録を回避する。
// 事実が1件も無い場合は空文字を返す（セクションごと出力しない）。
function renderSinglePlantProfileSection(
  displayPlantName,
  profile,
  detail = {},
  plantFamily = '',
  isAdditional = false,
) {
  const facts = buildPlantProfileFacts(profile, false);
  if (facts.length === 0) return '';

  const sourcePlantName = String(profile.sourcePlantName || displayPlantName).trim();
  const profileScientificName = String(
    profile.scientificName || (!isAdditional ? detail.scientificName : '') || '',
  ).trim();
  const familyLabel = String(
    profile.family || (!isAdditional ? (plantFamily || detail.familyName || detail.family) : '') || '',
  ).trim();
  const source = String(profile.source || '').trim();
  const { heading: mainHeading, paragraphs, fields } = plantProfilePresentation(facts, false);
  const entry = getBibliographyEntry(source);
  const authorYear = entry ? formatCitationAuthorYear(entry) : '';

  const dlItems = (isAdditional ? facts : fields)
    .map(({ label, value }) => `
          <dt>${escapeHtml(label)}</dt>
          <dd>${escapeHtml(value)}</dd>`)
    .join('');

  const sourceIdentityHtml = isAdditional ? `
          <dt>出典上の植物名</dt>
          <dd>${escapeHtml(sourcePlantName)}</dd>${profileScientificName ? `
          <dt>出典上の学名</dt>
          <dd>${escapeHtml(profileScientificName)}</dd>` : ''}${familyLabel ? `
          <dt>出典上の科名</dt>
          <dd>${escapeHtml(familyLabel)}</dd>` : ''}` : '';
  const heading = isAdditional
    ? `「${sourcePlantName}」としての植物プロフィール`
    : mainHeading;
  const intro = isAdditional ? '' : paragraphs.map(value => `<p>${escapeHtml(value)}</p>`).join('');
  const list = sourceIdentityHtml || dlItems ? `<dl>${sourceIdentityHtml}${dlItems}</dl>` : '';
  const references = plantProfileReferences(profile).map(({ source: label, url, notes }, index) => {
    const title = url
      ? `<a href="${escapeHtml(url)}">${escapeHtml(label)}</a>`
      : escapeHtml([authorYear, label].filter(Boolean).join(' '));
    const taxon = index === 0 ? profile.identification?.referenceTaxon : '';
    return [`出典：${title}`, ...(taxon ? [`識別の対象　<i>${escapeHtml(taxon)}</i>`] : []), ...notes.map(escapeHtml)].join('<br>');
  }).join('<br>');

  return `
      <section class="description plant-profile">
        <h3>${escapeHtml(heading)}</h3>
        ${intro}${list}${references ? `
        <p class="profile-source">${references}</p>` : ''}
      </section>`;
}

function renderNameNote(note) {
  if (!note) return '';
  const compare = note.compare.map(name =>
    `<a href="${escapeHtml(buildPlantPath(name, 'ja'))}">${escapeHtml(name)}</a>`).join('・');
  const references = note.sources.map(({ source, url }) => url
    ? `<a href="${escapeHtml(url)}">${escapeHtml(source)}</a>` : escapeHtml(source)).join('<br>');
  return `<aside class="description" aria-label="記録上の名前"><p>${escapeHtml(note.text)}</p>
    ${compare ? `<p>見比べる　${compare}</p>` : ''}
    <p class="profile-source">出典　${references}</p></aside>`;
}

export function renderPlantProfileSections(
  displayPlantName,
  detail = {},
  plantFamily = '',
) {
  const profileEntries = [
    ...(detail?.profile ? [{ profile: detail.profile, isAdditional: false }] : []),
    ...(detail?.additionalProfiles || [])
      .map((profile) => ({ profile, isAdditional: true })),
  ];
  return renderNameNote(detail.nameNote) + profileEntries
    .map(({ profile, isAdditional }) => renderSinglePlantProfileSection(
      displayPlantName,
      profile,
      detail,
      plantFamily,
      isAdditional,
    ))
    .join('');
}

export function getPlantProfileTopicLabels(profile = {}) {
  if (profile.identification && !profile.identification.distributionPage) {
    return buildPlantProfileFacts(profile, false)
      .filter(({ key }) => !['similarTaxa', 'distinguishingFeatures'].includes(key))
      .map(({ label }) => label);
  }
  return [
    [profile.identification?.text, profile.identification?.kind.startsWith('genus_') ? '属の特徴' : '見分け方'],
    [profile.distribution, profile.identification?.specimen ? '採集記録' : '分布'],
    [profile.distinguishingFeatures, '見分け方'],
    [profile.habitat, '生育環境'],
    [profile.flowerPeriod, '花期'],
  ]
    .filter(([value]) => String(value || '').trim())
    .map(([, label]) => label);
}

export function buildPlantProfileMetaDescription(
  displayPlantName,
  profile = {},
  detail = {},
  plantFamily = '',
) {
  const sourcePlantName = String(profile.sourcePlantName || displayPlantName).trim();
  const scientificName = String(profile.scientificName || detail?.scientificName || '').trim();
  const family = String(profile.family || plantFamily || detail?.familyName || detail?.family || '').trim();
  const similarTaxa = String(profile.similarTaxa || '').trim();
  const distinguishingFeatures = String(profile.distinguishingFeatures || '').trim();
  const source = String(profile.source || '').trim();
  const identity = [scientificName, family].filter(Boolean).join('・');
  const comparison = similarTaxa ? `${similarTaxa}との見分け方` : '類似種との見分け方';
  const profileIdentity = `${sourcePlantName}${identity ? `（${identity}）` : ''}`;
  // 新しい識別文の出典と、分布・生育環境などの出典は異なる場合がある。
  // 紹介文も実際の記載に合わせ、存在しない分布や書名を補わない。
  if (profile.identification?.text && !profile.identification.distributionPage) {
    const summary = `${profileIdentity}の見分け方。${profile.identification.text}`;
    return summary.length <= 180 ? summary : `${summary.slice(0, 177).trimEnd()}…`;
  }
  const profileTopics = getPlantProfileTopicLabels(profile)
    .filter((label) => !distinguishingFeatures || label !== '見分け方');
  const topicParts = [
    ...profileTopics,
    ...(distinguishingFeatures ? [comparison] : []),
  ];
  const topicSummary = topicParts.length > 0
    ? topicParts.join('・')
    : '分類';
  const raw = [
    `${displayPlantName}の植物プロフィール。`,
    sourcePlantName !== displayPlantName
      ? `出典では「${sourcePlantName}」として記載。`
      : '',
    profile.identification?.reference
      ? `${profileIdentity}の見分け方と、${source}に基づく分布を掲載。`
      : `${profileIdentity}の${topicSummary}を${source ? `『${source}』に基づいて` : ''}掲載。`,
    distinguishingFeatures ? `識別点：${distinguishingFeatures}` : '',
  ].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  return raw.length <= 180 ? raw : `${raw.slice(0, 177).trimEnd()}…`;
}
