import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import Papa from 'papaparse';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const audit = JSON.parse(read('data/source_audits/japanese-wild-plants-identification-keys-2026-12-27.json'));
const speciesAudit = JSON.parse(read('data/source_audits/plant-species-identification-2026-12-27.json'));
const { sources } = JSON.parse(read('data/source_audits/japanese-wild-plants-source-scope-2026-07-12.json'));

function verifyPages(printed, pdf, source) {
  const pages = printed.split(';').map(Number);
  return pages.every(page => Number.isInteger(page) &&
    page >= source.printed_page_start && page <= source.printed_page_end) &&
    [...new Set(pages.map(page => Math.floor(page / 2) + 1))].join(';') === pdf;
}

function reviewedRows(audit) {
  const csv = read(audit.file);
  if (createHash('sha256').update(csv).digest('hex') !== audit.sha256) {
    throw new Error('植物の識別点と確認済み台帳が一致しません');
  }
  const { data, errors } = Papa.parse(csv, { header: true, skipEmptyLines: true });
  if (errors.length) throw new Error(errors[0].message);
  return data;
}

// 『日本の野生植物』で属までしか扱えなかった種に限り、別資料の種別記載を使う。
// 元の属の頁は識別・分布のいずれの出典にも流用しない。
function applySpeciesAccounts(keys, owners) {
  const reviews = new Map(speciesAudit.reviews.map(row => [row.profile_id, row]));
  if (reviews.size !== speciesAudit.reviews.length) throw new Error('植物の種別資料の確認台帳に重複があります');
  for (const row of reviewedRows(speciesAudit)) {
    const id = row.profile_id;
    const key = keys.get(id);
    const review = reviews.get(id);
    const url = new URL(row.url);
    if (!key?.kind.startsWith('genus_') || key.name !== row.plant_name ||
        owners.get(id).scientific_name !== row.scientific_name ||
        review?.decision !== 'include' || review.plant_name !== key.name ||
        !review.cross_check_url || !row.text || !row.source || url.protocol !== 'https:' ||
        (url.pathname.endsWith('.pdf') ? !row.pdf_page || url.hash !== `#page=${row.pdf_page}` : row.pdf_page)) {
      throw new Error(`植物の種別資料の対象・出典が不正です ${id} ${row.plant_name}`);
    }
    reviews.delete(id);
    keys.set(id, {
      name: key.name,
      kind: 'species_reference',
      text: row.text,
      reference: { source: row.source, url: row.url, printedPage: row.printed_page },
      distributionPage: key.distributionPage,
    });
  }
  if (reviews.size || [...keys.values()].some(key => key.kind.startsWith('genus_'))) {
    throw new Error('属の特徴だけだった植物と種別資料の対応に不足があります');
  }
}

// 検索表と種別解説の頁は異なる。和名・異名を使って他の記述に付け替えない。
export function attachPlantIdentificationKeys(profiles) {
  const data = reviewedRows(audit);

  const owners = new Map(profiles.map(row => [row.profile_id, row]));
  const keys = new Map();
  const remaining = { ...audit.counts };
  for (const row of data) {
    const id = row.profile_id;
    const owner = owners.get(id);
    const source = sources[row.source];
    if (keys.has(id) || row.decision !== 'include' || !row.text ||
        !owner || !owner.distribution || owner.distinguishing_features || owner.similar_taxa ||
        owner.plant_name !== row.plant_name || owner.genus_jp !== row.genus_jp ||
        owner.source !== row.source || !source || source.source_pdf_sha256 !== audit.sources[row.source] ||
        !verifyPages(row.printed_page, row.pdf_page, source) ||
        !verifyPages(row.distribution_printed_page, row.distribution_pdf_page, source) ||
        !row.distribution_printed_page.split(';').every(p => owner.printed_page.split(';').includes(p)) ||
        !(remaining[row.kind] > 0) || (row.kind.startsWith('genus_') && !row.text.includes(row.genus_jp))) {
      throw new Error(`植物の識別点の対象・出典が不正です ${id} ${row.plant_name}`);
    }
    remaining[row.kind]--;
    keys.set(id, {
      name: row.plant_name,
      kind: row.kind,
      text: row.text,
      printedPage: row.printed_page,
      distributionPage: row.distribution_printed_page,
      ...(row.topic && { topic: row.topic }),
      ...(row.supplement && { supplement: row.supplement }),
      ...(row.record_type === 'specimen' && { specimen: true }),
    });
  }
  if (owners.size !== profiles.length || Object.values(remaining).some(Boolean)) {
    throw new Error('植物プロフィールのIDが重複しているか、識別点の件数が一致しません');
  }
  applySpeciesAccounts(keys, owners);
  return profiles.map(row => keys.has(row.profile_id)
    ? { ...row, identification: keys.get(row.profile_id) } : row);
}
