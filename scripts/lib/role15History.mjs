import {projectNH29PriorRows,projectNH29PriorRaw} from './nh29History.mjs';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const sha = x => createHash('sha256').update(x).digest('hex');
const rowDigest = rows => sha(JSON.stringify(rows.map(row =>
  Object.fromEntries(Object.keys(row).sort().map(k => [k, row[k]])))));
const fixtureDigest = '7e8d742fc8b6037b90684f1b22979d1b292c9cdf40bed1773dda9bab6362b30c';
const defaultRoot = fileURLToPath(new URL('../../', import.meta.url));
export function readRole15Audit(root = defaultRoot) {
  const bytes = fs.readFileSync(path.join(root, 'data/source_audits/twenty-eighth-role-corrections-2026-12-27.json'));
  if (sha(bytes) !== fixtureDigest) throw new Error('Unexpected source role audit digest');
  const f = JSON.parse(bytes);
  if (f.table !== 'hostplants' || f.id_key !== 'record_id' || f.rows.length !== 15)
    throw new Error('Unexpected source role audit scope');
  return f;
}

// Only the exact reviewed successor can be projected to its predecessor.
// This projection is read-only, never input for publication.
export function projectRole15PriorRows(input, table, { root = defaultRoot, strict = false } = {}) {
  input=projectNH29PriorRows(input,table,{root,strict:false});
  if (table !== 'hostplants') return input;
  const f = readRole15Audit(root);
  const hash = rowDigest(input);
  if (input.length === f.before_count && hash === f.before_rows_sha256) return input;
  if (input.length !== f.after_count || hash !== f.after_rows_sha256) {
    if (strict) throw new Error('Unexpected reviewed host role successor');
    return input;
  }
  const byId = new Map(input.map(row => [row.record_id, row]));
  const valid = byId.size === input.length && f.rows.every(r => isDeepStrictEqual(byId.get(r.id), r.after));
  if (!valid) throw new Error('Unexpected source role postimage');
  const reverse = new Map(f.rows.map(r => [r.id, r.before]));
  const prior = input.map(r => reverse.get(r.record_id) ?? r);
  if (rowDigest(prior) !== f.before_rows_sha256) throw new Error('Unexpected earlier host role rows');
  return prior;
}

export function projectRole15PriorRaw(input, table, { root = defaultRoot, strict = false } = {}) {
  input=projectNH29PriorRaw(input,table,{root,strict:false});
  if (table !== 'hostplants') return input;
  const f = readRole15Audit(root);
  const hash = sha(input);
  if (hash === f.before_sha256) return input;
  if (hash !== f.after_sha256) {
    if (strict) throw new Error('Unexpected exact source role host successor');
    return input;
  }
  const lines = input.toString('utf8').match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
  if (lines.length !== f.after_count + 1) throw new Error('Unexpected source role row count');
  for (const r of f.rows) {
    if (lines[r.index] !== r.corrected_text) throw new Error('Unexpected source role line: ' + r.id);
    lines[r.index] = r.original_text;
  }
  const prior = lines.join('');
  if (sha(prior) !== f.before_sha256) throw new Error('Unexpected prior host role bytes');
  return Buffer.isBuffer(input) ? Buffer.from(prior) : prior;
}
