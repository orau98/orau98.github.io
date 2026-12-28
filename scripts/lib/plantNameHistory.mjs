import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import Papa from 'papaparse';

const digest = data => createHash('sha256').update(data).digest('hex');
const rowDigest = rows => digest(JSON.stringify(rows.map(row =>
  Object.fromEntries(Object.keys(row).sort().map(key => [key, row[key]])))));
const expected = '5992832cc0e419d8e6ed1ba72bf6e9bc9c54544238ea18df79d9e245b74fffdc';
const defaultRoot = fileURLToPath(new URL('../../', import.meta.url));
export const plantNameAuditPath = 'data/source_audits/plant-name-coverage-2026-12-27.json';

// 以前の監査は当時のファイルで確認する。履歴の再現には、全行が一致する
// 確定版のみを使う。公開データをこの関数で書き戻すことはない。
export function readPlantNameAudit(root = defaultRoot) {
  const bytes = readFileSync(join(root, plantNameAuditPath));
  if (digest(bytes) !== expected) throw new Error('植物名の訂正台帳が一致しません');
  return JSON.parse(bytes);
}

const csvLine = row => Papa.unparse([Object.values(row)]) + '\r\n';

function replay(audit, input, reverse, serialize) {
  const [from, to] = reverse ? ['reviewed', 'original'] : ['original', 'reviewed'];
  const drop = new Set();
  const insert = [];
  for (const record of audit.records) {
    if (record[from]) {
      const index = record[from + '_index'];
      if (drop.has(index) || !isDeepStrictEqual(input[index], serialize(record[from]))) {
        throw new Error('植物名の訂正対象が異なります ' + record.record_id);
      }
      drop.add(index);
    }
    if (record[to]) insert.push([record[to + '_index'], serialize(record[to])]);
  }
  const result = input.filter((_, index) => !drop.has(index));
  for (const [index, row] of insert.sort(([a], [b]) => a - b)) result.splice(index, 0, row);
  return result;
}

export function replayPlantNames(bytes, { reverse = false, strict = true, root } = {}) {
  const audit = readPlantNameAudit(root);
  const [from, to] = reverse ? [audit.reviewed_sha256, audit.original_sha256]
    : [audit.original_sha256, audit.reviewed_sha256];
  const actual = digest(bytes);
  if (actual === to) return bytes;
  if (actual !== from) {
    if (strict) throw new Error('植物名の訂正前後のCSVと一致しません');
    return bytes;
  }
  const [header, ...lines] = bytes.toString('utf8').split(/(?<=\r\n)/);
  const text = header + replay(audit, lines, reverse, csvLine).join('');
  if (digest(text) !== to) throw new Error('植物名の訂正履歴を再現できません');
  return Buffer.isBuffer(bytes) ? Buffer.from(text) : text;
}

export function projectPlantNamePriorRows(rows, root) {
  const audit = readPlantNameAudit(root);
  if (rowDigest(rows) !== audit.reviewed_rows_sha256) return rows;
  const prior = replay(audit, rows, true, record => record);
  if (rowDigest(prior) !== audit.original_rows_sha256) {
    throw new Error('植物名の訂正前の記録を再現できません');
  }
  return prior;
}

// The longhorn importer can run while unrelated rows (e.g. older moth
// spellings) are awaiting review. Check its complete set of successors,
// including removals, then reconstruct the old read-only comparison by ID.
export function priorLonghornHostEvidence(rows, root) {
  const records = readPlantNameAudit(root).records.filter(
    r => (r.original ?? r.reviewed).reference === '日本産カミキリムシ'
  );
  const ids = new Set(records.map(r => r.record_id));
  const actual = rows.filter(r => ids.has(r.record_id));
  const seen = new Map(actual.map(r => [r.record_id, r]));
  if (seen.size !== actual.length) throw new Error('カミキリムシの寄主記録IDが重複しています');
  if (!records.some(r => !r.original && seen.has(r.record_id))) return rows;
  for (const { record_id, reviewed } of records) {
    if (!isDeepStrictEqual(seen.get(record_id) ?? null, reviewed)) {
      throw new Error(record_id + ': カミキリムシの寄主記録が原典再照合後の状態と異なります');
    }
  }
  return rows.filter(r => !ids.has(r.record_id)).concat(records.flatMap(r => r.original ?? []));
}
