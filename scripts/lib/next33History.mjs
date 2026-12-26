import { projectLaterPriorRows, projectLaterPriorRaw, projectLaterPriorBib } from './laterSourceHistory.mjs';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const digest = 'b0e2a50855482d200a0fc092145be06835943b65ae8ee4e60c62ea52ac31d2f5';
const defaultRoot = fileURLToPath(new URL('../../', import.meta.url));
export function readNext33Audit(root = defaultRoot) {
  const bytes = fs.readFileSync(path.join(root, 'data/source_audits/twenty-sixth-source-additions-2026-12-26.json'));
  if (sha(bytes) !== digest) throw new Error('Unexpected next33 audit digest');
  return JSON.parse(bytes);
}

// Only the exact latest audited postimages are reversible, and only in
// historical validation. Never write this projection back to live data.
export function projectNext33PriorRows(input, table, { root = defaultRoot, strict = false } = {}) {
  input = projectLaterPriorRows(input, table, { root, strict });
  const fixture = readNext33Audit(root).tables[table];
  if (!fixture?.rows.length) return input;
  const key = fixture.id_key;
  const byId = new Map(input.map(row => [row[key], row]));
  const exact = byId.size === input.length &&
    fixture.rows.every(row => isDeepStrictEqual(byId.get(row.id), row.after));
  if (!exact) {
    if (strict) throw new Error('Unexpected reviewed ' + (table === 'hostplants' ? 'host' : 'note') + ' next33 successor');
    return input;
  }
  // Every targeted postimage must be present; duplicate IDs are rejected.
  const reverse = new Map(fixture.rows.map(row => [row.id, row.before]));
  return input.flatMap(row => reverse.has(row[key]) ?
    (reverse.get(row[key]) ? [reverse.get(row[key])] : []) : [row]);
}

export function projectNext33PriorRaw(input, table, { root = defaultRoot, strict = false } = {}) {
  input = projectLaterPriorRaw(input, table, { root, strict });
  const fixture = readNext33Audit(root).tables[table];
  if (!fixture?.rows.length) return input;
  if (sha(input) !== fixture.after_sha256) {
    if (strict) throw new Error('Unexpected exact next33 successor: ' + table);
    return input;
  }
  const lines = input.toString('utf8').match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
  if (lines.length !== fixture.after_count + 1) throw new Error('Unexpected next33 row count: ' + table);
  for (const row of [...fixture.rows].sort((a,b) => b.after_index-a.after_index)) {
    if (lines[row.after_index] !== row.corrected_text) throw new Error('Unexpected reviewed row: ' + row.id);
    if (row.before === null) lines.splice(row.after_index, 1);
    else lines[row.after_index] = row.original_text;
  }
  const previous = lines.join('');
  if (sha(previous) !== fixture.before_sha256) throw new Error('Unexpected projected prior bytes: ' + table);
  return Buffer.isBuffer(input) ? Buffer.from(previous) : previous;
}

export function projectNext33PriorBib(file, input, { root = defaultRoot, strict = false } = {}) {
  input = projectLaterPriorBib(file, input, { root, strict });
  if (file !== 'src/utils/bibliographySupplement.js') return input;
  const fixture = readNext33Audit(root).bibliography;
  if (sha(input) !== fixture.after_sha256) {
    if (strict) throw new Error('Unexpected next33 bibliography successor');
    return input;
  }
  const text = input.toString('utf8');
  const suffix = fixture.append_text + '];\n';
  if (!text.endsWith(suffix)) throw new Error('Unexpected next33 bibliography append');
  const previous = text.slice(0, -suffix.length) + '];\n';
  if (sha(previous) !== fixture.before_sha256) throw new Error('Unexpected projected prior bibliography bytes');
  return Buffer.isBuffer(input) ? Buffer.from(previous) : previous;
}
