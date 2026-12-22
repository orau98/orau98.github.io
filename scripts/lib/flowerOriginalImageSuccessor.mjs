import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const LEDGER_PATH = path.join(ROOT, 'data/source_audits/flower-visiting-moths-original-image-corrections-2026-12-23.json');
const LEDGER_SHA256 = '45aff9436f13765e90c55bb3439fd7ec9cb9a35117fbc60ab10b026630b752bd';

export function readFlowerImageSuccessor() {
  const bytes = fs.readFileSync(LEDGER_PATH);
  if (crypto.createHash('sha256').update(bytes).digest('hex') !== LEDGER_SHA256) throw new Error('Flower image successor ledger SHA-256 mismatch');
  const ledger = JSON.parse(bytes);
  const ids = new Set(ledger.changes.map(({ id }) => id));
  const counts = {
    modified: ledger.changes.filter(({ before, after }) => before && after).length,
    removed: ledger.changes.filter(({ before, after }) => before && !after).length,
    added: ledger.changes.filter(({ before, after }) => !before && after).length,
  };
  if (ids.size !== 126 || ledger.changes.length !== 126 || counts.modified !== 102 || counts.removed !== 4 || counts.added !== 20 || ledger.counts.net !== 16
      || ledger.changes.some(({ id, before, after, evidence }) => !evidence || (!before && !after) || (before && before.record_id !== id) || (after && after.record_id !== id))) {
    throw new Error('Flower image successor ledger integrity mismatch');
  }
  return ledger;
}
const rowMatches = (row, expected) => expected === null
  ? row === undefined
  : row !== undefined && Object.keys(row).filter((column) => column !== '__recordIndex').length === Object.keys(expected).length
    && Object.entries(expected).every(([column, value]) => row[column] === value);

// Historical replay must accept only the complete exact preimage or complete
// source-backed successor, never a partially reverted or silently changed set.
export function flowerImageSuccessorState(rows) {
  const ledger = readFlowerImageSuccessor();
  const byId = new Map();
  for (const row of rows) {
    if (!row.record_id || byId.has(row.record_id)) throw new Error('Duplicate or blank record ID in flower image successor check');
    byId.set(row.record_id, row);
  }
  const before = ledger.changes.every(({ id, before: value }) => rowMatches(byId.get(id), value));
  const after = ledger.changes.every(({ id, after: value }) => rowMatches(byId.get(id), value));
  if (before === after) throw new Error('Flower image successor is partial or differs from the exact original-image ledger');
  return { stage: after ? 'after' : 'before', net: after ? 16 : 0 };
}

export function restoreFlowerImagePreimage(rows) {
  if (flowerImageSuccessorState(rows).stage === 'before') return rows;
  const ledger = readFlowerImageSuccessor();
  const old = new Map(ledger.changes.map(({ id, before }) => [id, before]));
  const output = rows.flatMap((row) => old.has(row.record_id) ? (old.get(row.record_id) ? [old.get(row.record_id)] : []) : [row]);
  output.push(...ledger.changes.filter(({ before, after }) => before && after === null).map(({ before }) => before));
  if (flowerImageSuccessorState(output).stage !== 'before') throw new Error('Could not restore exact flower image preimage for historical replay');
  return output;
}
