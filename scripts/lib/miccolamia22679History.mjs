import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { isDeepStrictEqual } from 'node:util';

const fixtureUrl = new URL('../../data/source_audits/miccolamia-22679-junior-synonym-2026-12-27.json', import.meta.url);
const expectedFixtureSha = 'b7468c46fec8334ab97230993bbefbf8d552773527cf298c9c14565e27dad379';
const sha = input => createHash('sha256').update(input).digest('hex');
const sorted = row => Object.fromEntries(Object.keys(row).sort().map(k => [k, row[k]]));
const rowSha = row => sha(JSON.stringify(sorted(row)));
const rowsSha = rows => sha(JSON.stringify(rows.map(sorted)));

export function readMiccolamiaAudit() {
  const bytes = fs.readFileSync(fixtureUrl);
  if (sha(bytes) !== expectedFixtureSha) throw new Error('Unexpected Miccolamia source audit digest');
  const audit = JSON.parse(bytes);
  const m = audit.tables.insects;
  const owner = m.ownerBefore, old = m.legacyBefore, after = m.ownerAfter;
  if (audit.parent !== '1c67caafb0881bf74c261fb831c11b38bdbd6878'
      || old.insect_id !== 'species-22679' || owner.insect_id !== 'species-22678'
      || old.japanese_name !== '' || old.other_names !== 'シロチビコブカミキリ'
      || owner.synonyms !== '' || owner.other_names !== ''
      || !isDeepStrictEqual(after, { ...owner, synonyms: old.scientific_name, other_names: old.other_names })
      || rowSha(owner) !== m.ownerBeforeSha || rowSha(old) !== m.legacyBeforeSha || rowSha(after) !== m.ownerAfterSha
      || audit.tables.hostplants.dependencies.length !== 1 || audit.tables.hostplants.dependencies[0].row.insect_id !== owner.insect_id
      || audit.tables.general_notes.dependencies.length !== 0) throw new Error('Unexpected Miccolamia owner/merge contract');
  return audit;
}

export function projectMiccolamiaPriorRaw(input, table, { strict = false } = {}) {
  const file = readMiccolamiaAudit().tables[table];
  if (!file) return input;
  const digest = sha(input);
  if (digest === file.beforeSha) return input;
  if (table !== 'insects' || digest !== file.afterSha) {
    if (strict) throw new Error('Unexpected Miccolamia raw input: ' + table);
    return input;
  }
  const source = input.toString('utf8');
  const start = source.indexOf(file.afterBlockUtf8);
  if (start < 0 || source.indexOf(file.afterBlockUtf8, start + 1) >= 0) throw new Error('Miccolamia exact postimage missing or repeated');
  const prior = source.slice(0, start) + file.beforeBlockUtf8 + source.slice(start + file.afterBlockUtf8.length);
  if (sha(prior) !== file.beforeSha) throw new Error('Unexpected Miccolamia prior raw');
  return Buffer.isBuffer(input) ? Buffer.from(prior) : prior;
}

export function projectMiccolamiaPriorRows(input, table, { strict = false } = {}) {
  const file = readMiccolamiaAudit().tables[table];
  if (!file) return input;
  const digest = rowsSha(input);
  if (digest === file.orderedRowsSha && input.length === file.rows) return input;
  if (table !== 'insects' || digest !== file.orderedAfterRowsSha || input.length !== file.afterRows) {
    if (strict) throw new Error('Unexpected Miccolamia ordered rows: ' + table);
    return input;
  }
  const i = input.findIndex(row => row.insect_id === file.ownerAfter.insect_id);
  if (i < 1 || !isDeepStrictEqual(input[i], file.ownerAfter)
      || input[i - 1].insect_id !== file.previousRowId || input[i + 1].insect_id !== file.nextRowId
      || input.some(row => row.insect_id === file.legacyBefore.insect_id)) throw new Error('Unexpected Miccolamia exact postimage scope');
  const prior = [...input.slice(0, i), file.ownerBefore, file.legacyBefore, ...input.slice(i + 1)];
  if (rowsSha(prior) !== file.orderedRowsSha || prior.length !== file.rows) throw new Error('Unexpected Miccolamia prior rows');
  return prior;
}
