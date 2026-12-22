import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const LEDGER_PATH = path.join(ROOT, 'data/source_audits/flower-visiting-moths-original-image-corrections-later-2026-12-23.json');
const LEDGER_SHA256 = 'c4b770ac61c3a0e8e0710f532dfe0a77933f5db3940f474d025107ae7281cc11';

export function readLaterFlowerImageSuccessor() {
  const bytes = fs.readFileSync(LEDGER_PATH);
  if (crypto.createHash('sha256').update(bytes).digest('hex') !== LEDGER_SHA256) throw new Error('Flower image successor ledger SHA-256 mismatch');
  const ledger = JSON.parse(bytes);
  const ids = new Set(ledger.changes.map(({ id }) => id));
  const counts = {
    modified: ledger.changes.filter(({ before, after }) => before && after).length,
    removed: ledger.changes.filter(({ before, after }) => before && !after).length,
    added: ledger.changes.filter(({ before, after }) => !before && after).length,
  };
  if (ids.size !== 200 || ledger.changes.length !== 200 || counts.modified !== 16 || counts.removed !== 26 || counts.added !== 158 || ledger.counts.net !== 132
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
export function laterFlowerImageSuccessorState(rows) {
  const ledger = readLaterFlowerImageSuccessor();
  const byId = new Map();
  for (const row of rows) {
    if (!row.record_id || byId.has(row.record_id)) throw new Error('Duplicate or blank record ID in flower image successor check');
    byId.set(row.record_id, row);
  }
  const before = ledger.changes.every(({ id, before: value }) => rowMatches(byId.get(id), value));
  const after = ledger.changes.every(({ id, after: value }) => rowMatches(byId.get(id), value));
  if (before === after) throw new Error('Flower image successor is partial or differs from the exact original-image ledger');
  return { stage: after ? 'after' : 'before', net: after ? 132 : 0 };
}

export function restoreLaterFlowerImagePreimage(rows) {
  if (laterFlowerImageSuccessorState(rows).stage === 'before') return rows;
  const ledger = readLaterFlowerImageSuccessor();
  const old = new Map(ledger.changes.map(({ id, before }) => [id, before]));
  const output = rows.flatMap((row) => old.has(row.record_id) ? (old.get(row.record_id) ? [old.get(row.record_id)] : []) : [row]);
  output.push(...ledger.changes.filter(({ before, after }) => before && after === null).map(({ before }) => before));
  if (laterFlowerImageSuccessorState(output).stage !== 'before') throw new Error('Could not restore exact flower image preimage for historical replay');
  return output;
}

// Historical pre-audit input may lack a few rows that the July ledger itself
// creates. Only project when positive evidence of this exact later successor
// is present. Final validation always checks the strict all-before/all-after state.
export function projectLaterFlowerImageForHistoricalClassification(rows) {
  const byId = new Map(rows.map((row) => [row.record_id, row]));
  const ledger = readLaterFlowerImageSuccessor();
  const hasAfter = ledger.changes.some(({ id, before, after }) => after && rowMatches(byId.get(id), after) && !rowMatches(byId.get(id), before));
  return hasAfter ? restoreLaterFlowerImagePreimage(rows) : rows;
}
