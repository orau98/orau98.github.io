// 日本語ページの出典欄。記録の出典文字列を文献情報に結び付け、重複を除いて表示する。
import { isAmazonAssociateUrl } from '../../../../src/utils/amazonAssociates.js';
import {
  formatBibliographyCitation,
  formatCitationAuthorYear,
  getBibliographyEntry,
  normalizeCitationMatchKey,
} from '../../../../src/utils/bibliography.js';
import { isNamedDeadLeafRecord, isPlantHostRecord } from '../../../../src/utils/hostResource.js';
import { isNamedSubstrateEvidence } from '../../../../src/utils/sourceNonfeedingEvidence.js';
import { getCompactReferenceMeta, getSourceLink } from '../../../../src/utils/sourceLinks.js';
import { escapeHtml } from '../html.mjs';
import { normalizePlantName } from './plantNames.mjs';

const isInternalSourceLabel = (value = '') => {
  const source = String(value || '').trim();
  return !source || /\.csv\b|hostplants|insects|normalized_data|public\//i.test(source);
};

function splitReferenceTokens(value = '') {
  return String(value || '')
    .split(/[;；]|(?:\s+[\/／]\s+)/)
    .map((token) => token.trim())
    .filter(Boolean);
}

function formatCitationShortPlain(entry, rawReference = '') {
  return entry ? formatCitationAuthorYear(entry) || entry.title : getCompactReferenceMeta(rawReference).label;
}

// Keep the precise locator on the link, but display the full article citation
// in the static page and JSON-LD. Never infer a PDF page from a printed number.
function linkedArticle(reference, location) {
  if (!location) return null;
  const entry = getBibliographyEntry(reference);
  return entry?.type === 'article' && entry.key === reference && entry.pageLinks?.[location] ? entry : null;
}

function formatCitationPlain(entry, rawReference = '') {
  return entry ? formatBibliographyCitation(entry) : rawReference;
}

function formatArticleWithPages(entry, locations) {
  const plain = formatBibliographyCitation(entry);
  const title = escapeHtml(plain);
  const label = escapeHtml(formatCitationAuthorYear(entry) || entry.title);
  const links = [...locations].map(([page, url]) =>
    `<a class="citation-source-link" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(page)}頁</a>`);
  const first = escapeHtml(locations.values().next().value);
  return {
    plain,
    html: `<cite><span class="citation-bibliography">${title}</span> ${links.join('、')}</cite>`,
    shortHtml: `<cite><a href="${first}" target="_blank" rel="noopener noreferrer">${label}</a></cite>`,
  };
}

function formatCitationHtml(entry, rawReference = '') {
  const display = formatCitationPlain(entry, rawReference);
  const link = entry?.url || getSourceLink(rawReference);
  const label = escapeHtml(display);
  if (!link) return `<cite>${label}</cite>`;

  const isAssociate = isAmazonAssociateUrl(link);
  const rel = isAssociate ? 'sponsored nofollow noopener noreferrer' : 'noopener noreferrer';
  const linkLabel = isAssociate ? '購入先' : '出典ページ';
  return `<cite><span class="citation-bibliography">${label}</span> <a class="citation-source-link" href="${escapeHtml(link)}" target="_blank" rel="${rel}">${linkLabel}</a></cite>`;
}

function formatCitationShortHtml(entry, rawReference = '') {
  const display = formatCitationShortPlain(entry, rawReference);
  const link = entry?.url || getSourceLink(rawReference);
  const label = escapeHtml(display);
  if (!link) return `<cite>${label}</cite>`;

  const isAssociate = isAmazonAssociateUrl(link);
  const rel = isAssociate ? 'sponsored nofollow noopener noreferrer' : 'noopener noreferrer';
  return `<cite><a href="${escapeHtml(link)}" target="_blank" rel="${rel}">${label}</a></cite>`;
}

function buildCitationEntriesFromReferences(rawReferences = []) {
  const entries = [];
  const seen = new Set();
  const articles = new Map();

  rawReferences
    .flatMap(splitReferenceTokens)
    .filter((reference) => reference && !isInternalSourceLabel(reference))
    .forEach((rawReference) => {
      const parts = rawReference.match(/^(.*?) (pp?\. (\d+(?:[–-]\d+)?))$/);
      const article = parts && linkedArticle(parts[1], parts[2]);
      if (article) {
        if (!articles.has(article.key)) {
          const group = { article, locations: new Map() };
          articles.set(article.key, group);
          entries.push(group);
        }
        articles.get(article.key).locations.set(parts[3], article.pageLinks[parts[2]]);
        return;
      }
      const entry = getBibliographyEntry(rawReference);
      const plain = formatCitationPlain(entry, rawReference);
      const key = `citation:${normalizeCitationMatchKey(plain)}`;
      if (!key || seen.has(key)) return;
      seen.add(key);
      entries.push({
        plain,
        html: formatCitationHtml(entry, rawReference),
        shortHtml: formatCitationShortHtml(entry, rawReference),
      });
    });

  return entries.map(item => item.article
    ? formatArticleWithPages(item.article, item.locations)
    : item);
}

export function buildInsectCitationEntries(insect) {
  const references = [];
  if (Array.isArray(insect.hostPlantsDetailed)) {
    insect.hostPlantsDetailed.forEach((hostPlant) => {
      if (hostPlant?.reference) references.push(hostPlant.reference);
    });
  }
  if (Array.isArray(insect.generalNotes)) {
    insect.generalNotes.forEach((note) => {
      if (!note?.reference) return;
      const location = note.page ? 'p. ' + note.page : '';
      references.push(linkedArticle(note.reference, location)
        ? note.reference + ' ' + location
        : note.reference);
    });
  }
  return buildCitationEntriesFromReferences(references);
}

export function buildPlantCitationEntries(relatedInsects = [], plantName = '') {
  const targetPlantNames = new Set(
    [plantName, normalizePlantName(plantName)]
      .map((value) => String(value || '').trim())
      .filter(Boolean),
  );
  const references = [];

  relatedInsects.forEach((insect) => {
    if (Array.isArray(insect.hostPlantsDetailed)) {
      insect.hostPlantsDetailed.forEach((hostPlant) => {
        if (!isPlantHostRecord(hostPlant) && !isNamedDeadLeafRecord(hostPlant) && !isNamedSubstrateEvidence(hostPlant)) return;
        const candidateNames = [
          hostPlant?.name,
          hostPlant?.displayName,
          normalizePlantName(hostPlant?.name || ''),
          normalizePlantName(hostPlant?.displayName || ''),
        ].map((value) => String(value || '').trim()).filter(Boolean);
        const matchesPlant = candidateNames.some((name) => targetPlantNames.has(name));
        if (matchesPlant && hostPlant?.reference) references.push(hostPlant.reference);
      });
    }
  });

  return buildCitationEntriesFromReferences(references);
}

export function renderCitationSummaryHtml(entries = [], maxItems = 2) {
  if (!entries.length) return '';
  const shown = entries.slice(0, maxItems).map((entry) => entry.shortHtml);
  const remaining = entries.length - shown.length;
  if (remaining > 0) {
    shown.push(`<span class="citation-more">ほか${remaining}件</span>`);
  }
  return shown.join('<br>');
}

export function renderCitationListHtml(entries = []) {
  if (!entries.length) return '';
  return `<ol class="citation-list">
          ${entries.map((entry) => `<li>${entry.html}</li>`).join('\n          ')}
        </ol>`;
}
