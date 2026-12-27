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

function formatCitationPlain(entry, rawReference = '') {
  return entry ? formatBibliographyCitation(entry) : rawReference;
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

  rawReferences
    .flatMap(splitReferenceTokens)
    .filter((reference) => reference && !isInternalSourceLabel(reference))
    .forEach((rawReference) => {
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

  return entries;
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
      if (note?.reference) references.push(note.reference);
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
