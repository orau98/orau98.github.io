import {projectKanagawaPriorBib} from '../../scripts/lib/kanagawaArchiveLinkHistory.mjs';
// 原典確認後に分割・統合した行だけを旧台帳の検証用に復元する。
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readAdultEcologyAudit } from '../../scripts/lib/adultEcologyHistory.mjs';
import Papa from 'papaparse';
import { projectFuture8PriorRaw, projectFuture8PriorRows, projectFuture8PriorBib } from './twenty-fifth-source-additions-successor.mjs';

export const audit = readAdultEcologyAudit();
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const manifest = table => ({ insects: audit.insects, general_notes: audit, hostplants: audit.hosts })[table];
const rowKey = row => row.record_id ?? row.insect_id;
function history(file) {
  const changes = file.reviews.flatMap(review => review.rows);
  const prior = changes.filter(x => x.before).sort((a, b) => a.before_index - b.before_index);
  const affected = new Set(changes.map(x => rowKey(x.before || x.after)));
  return { changes, prior, affected };
}

export function beforeAdultEcologyRows(rows, table) {
  rows = projectFuture8PriorRows(rows, table);
  const file = manifest(table);
  if (!file || rows.length !== file.after_count) return rows;
  const { changes, prior, affected } = history(file);
  const live = new Map(rows.map(row => [rowKey(row), row]));
  for (const { before, after } of changes) {
    const id = rowKey(before || after);
    assert.deepEqual(live.get(id), after ?? undefined, id);
  }
  const old = rows.filter(row => !affected.has(rowKey(row)));
  for (const { before_index, before } of prior) old.splice(before_index - 1, 0, before);
  assert.equal(old.length, file.before_count);
  return old;
}

export function beforeAdultEcologyRaw(input, table) {
  input = projectFuture8PriorRaw(input, table);
  const file = manifest(table);
  if (!file || sha(input) !== file.after_sha256) return input;
  const { prior, affected } = history(file);
  const lines = input.toString('utf8').match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
  assert.equal(lines.length, file.after_count + 1);
  const old = lines.filter(line => !affected.has(line.split(',', 1)[0]));
  for (const { before_index, before } of prior) {
    old.splice(before_index, 0, Papa.unparse([Object.values(before)]) + '\r\n');
  }
  const text = old.join('');
  assert.equal(sha(text), file.before_sha256);
  return Buffer.isBuffer(input) ? Buffer.from(text) : text;
}

export function beforeEcologyBibliography(input) {
  input = projectKanagawaPriorBib(input);
  input = projectFuture8PriorBib('src/utils/bibliographySupplement.js', input);
  const correction = audit.bibliography_title_correction;
  if (sha(input) === correction.after_sha256) {
    const text = input.toString('utf8').replace(correction.after, correction.before);
    assert.equal(sha(text), correction.before_sha256);
    return Buffer.isBuffer(input) ? Buffer.from(text) : text;
  }
  const { before_sha256, after_sha256, addition } = audit.bibliography;
  if (sha(input) !== after_sha256) return input;
  const text = input.toString('utf8').replace(addition, '');
  assert.equal(sha(text), before_sha256);
  return Buffer.isBuffer(input) ? Buffer.from(text) : text;
}

export function beforeAdultEcologyDisplay(text) {
  assert.equal(sha(text), audit.after_display_sha256);
  const live = JSON.parse(text);
  for (const { before, after, previous_entry: previous } of audit.display_reviews) {
    assert.deepEqual(live[before.record_id], [Object.values(before).slice(1), after.map(row => Object.values(row))]);
    if (previous) live[before.record_id] = previous;
    else delete live[before.record_id];
  }
  const entries = Object.entries(live);
  for (const { record_id, before_index, entry } of audit.superseded_display) {
    entries.splice(before_index, 0, [record_id, entry]);
  }
  const old = Object.fromEntries(entries);
  assert.equal(sha(JSON.stringify(old, null, 2) + '\n'), audit.before_display_sha256);
  return old;
}

// キゴケ科の記入のみが異なる同一文献の2行を扱った過去の検証用。
// 現行の1行に完全に一致するときに限り、別IDだった方の行を補う。
export function beforeSakabeConsolidation(rows) {
  const review = audit.hosts.reviews.find(entry => entry.source === 'saka');
  const [{ before, after, decision }] = review.rows;
  assert.equal(decision, 'archive_redundant');
  assert.equal(after, null);
  const retained = { ...before, record_id: 'hostplant-913349', plant_family: 'キゴケ科' };
  assert.deepEqual(rows.filter(row => row.record_id === retained.record_id), [retained]);
  assert.ok(!rows.some(row => row.record_id === before.record_id));
  return [...rows, before];
}
