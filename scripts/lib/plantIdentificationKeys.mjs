import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import Papa from 'papaparse';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const audit = JSON.parse(read('data/source_audits/japanese-wild-plants-identification-keys-2026-12-27.json'));
const { sources } = JSON.parse(read('data/source_audits/japanese-wild-plants-source-scope-2026-07-12.json'));

function verifyPages(printed, pdf, source) {
  const pages = printed.split(';').map(Number);
  return pages.every(page => Number.isInteger(page) &&
    page >= source.printed_page_start && page <= source.printed_page_end) &&
    [...new Set(pages.map(page => Math.floor(page / 2) + 1))].join(';') === pdf;
}

// 検索表と種別解説の頁は異なる。和名・異名を使って他の記述に付け替えない。
export function attachPlantIdentificationKeys(profiles) {
  const csv = read(audit.file);
  if (createHash('sha256').update(csv).digest('hex') !== audit.sha256) {
    throw new Error('植物の識別点と確認済み台帳が一致しません');
  }
  const { data, errors } = Papa.parse(csv, { header: true, skipEmptyLines: true });
  if (errors.length) throw new Error(errors[0].message);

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
  return profiles.map(row => keys.has(row.profile_id)
    ? { ...row, identification: keys.get(row.profile_id) } : row);
}
