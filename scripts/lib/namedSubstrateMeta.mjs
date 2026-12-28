import { isNamedSubstrateEvidence, isSourceNonfeedingEvidence } from '../../src/utils/sourceNonfeedingEvidence.js';
import { getSourceLink } from '../../src/utils/sourceLinks.js';
import { isAmazonAssociateUrl } from '../../src/utils/amazonAssociates.js';
import { escapeHtml } from './meta/html.mjs';

const OWNER = 'species-0910';

// This is an exact source-role view, not a general synonym or substrate rule.
export function namedSubstrateMetaRecordsForPlant(insect, plantName, normalize = (value) => value) {
  if (insect?.id !== OWNER) return [];
  const target = normalize(plantName);
  return (insect.hostPlantsDetailed || []).filter((record) =>
    isNamedSubstrateEvidence(record) && normalize(record.name) === target);
}

// Separate membership by verified owner ID, not by the Japanese insect name.
// Do not add new plant page names or host map entries.
export function makeNamedSubstrateMetaInsectIndex(insects, normalize = (value) => value) {
  const owners = insects.filter((insect) => insect.id === OWNER);
  if (owners.length > 1) throw new Error('Duplicate named-substrate metadata owner: ' + OWNER);
  const owner = owners[0];
  const index = new Map();
  for (const record of owner?.hostPlantsDetailed || []) {
    if (!isNamedSubstrateEvidence(record)) continue;
    index.set(normalize(record.name), [owner]);
  }
  return (plantName) => index.get(normalize(plantName)) || [];
}

// Owner-only static view. Keep unrelated substrate labels in their old list.
export function sourceNonfeedingMetaViewForInsect(insect, resolveNamedHref = () => null) {
  if (insect?.id !== OWNER) return { remaining: insect, items: [] };
  const records = (insect.hostPlantsDetailed || []).filter(isSourceNonfeedingEvidence);
  if (!records.length) return { remaining: insect, items: [] };
  const marked = new Set(records);
  return {
    remaining: { ...insect, hostPlantsDetailed: insect.hostPlantsDetailed.filter(record => !marked.has(record)) },
    items: records.map(record => ({
      name: record.name,
      href: isNamedSubstrateEvidence(record) ? resolveNamedHref(record.name) : null,
      records: [record],
    })),
  };
}

export function renderNamedSubstrateMetaSection(items, locale) {
  if (!items.length) return '';
  const english = locale === 'en';
  return `<section class="substrate-evidence" data-plant-relation="substrate" aria-labelledby="named-substrate-evidence-heading">
    <h3 id="named-substrate-evidence-heading">${english ? 'Dead wood substrates' : '枯死木等の利用'}</h3>
    <p>${english ? 'Feeding not confirmed.' : '摂食は確認されていない。'}</p>
    <ul>${items.map(({ name, href, sourceName, records }) => `<li>
      ${href ? `<a href="${escapeHtml(href)}">${escapeHtml(name)}</a>` : escapeHtml(name)}
      ${sourceName && sourceName !== name ? `<span class="meta-note">（${escapeHtml(sourceName)}）</span>` : ''}
      ${records.map((record) => {
        const href = getSourceLink(record.reference);
        const source = escapeHtml(record.reference || '');
        const rel = isAmazonAssociateUrl(href || '') ? 'sponsored nofollow noopener noreferrer' : 'noopener noreferrer';
        return `<p>${english ? 'Life stage: ' : '生活段階：'}${escapeHtml(english && record.lifeStage === '幼虫' ? 'Larva' : record.lifeStage || '')}</p>
          <p>${english ? 'Part noted: ' : '記録された部位：'}${escapeHtml(english && record.plantPart === '樹皮下' ? 'Under bark' : record.plantPart || '')}</p>
          <p>${english ? 'Source: ' : '出典：'}<cite>${href ? `<a href="${escapeHtml(href)}" target="_blank" rel="${rel}">${source}</a>` : source}</cite></p>
          <p>${escapeHtml(record.notes || '')}</p>`;
      }).join('')}
    </li>`).join('')}</ul>
  </section>`;
}
