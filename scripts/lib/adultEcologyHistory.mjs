import { projectI4PriorRows } from './i4History.mjs';
import { projectNext33PriorRows } from './next33History.mjs';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 過去の台帳を再検証するときに限り、再読後の全行が揃った種を
// 元の承認値で照合できるようにする。CSVの書き出し用データは変更しない。
const digest = '7fe3ded76d9150328ff5a4c4e28027e2b0a268035044ac98069f7e3ea0af5af3';
export function readAdultEcologyAudit(root = fileURLToPath(new URL('../../', import.meta.url))) {
  const file = path.join(root, 'data/source_audits/adult-ecology-2026-12-26.json');
  const bytes = fs.readFileSync(file);
  if (createHash('sha256').update(bytes).digest('hex') !== digest) {
    throw new Error('Unexpected adult ecology audit digest');
  }
  return JSON.parse(bytes);
}

// 同じ種・同じ出典の全行を照合する。旧行の再混入、欠落、追加、部分修正は許容しない。
export function verifyAdultEcologyRows(root, rows) {
  rows = projectNext33PriorRows(rows, 'general_notes', { root, strict: true });
  const audit = readAdultEcologyAudit(root);
  const bySpecies = Map.groupBy(rows, row => row.insect_id);
  const byId = new Map(rows.map(row => [row.record_id, row]));
  if (byId.size !== rows.length) throw new Error('Duplicate general note id');
  const file = path.join(root, 'normalized_data/general_note_display_revisions.json');
  const revisions = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const { record_id: id } of audit.superseded_display) {
    if (Object.hasOwn(revisions, id)) throw new Error('Superseded display revision ' + id);
  }
  for (const { before, after, decision } of audit.display_reviews) {
    const key = before.record_id;
    const raw = byId.get(key);
    const expected = [Object.values(before).slice(1), after.map(row => Object.values(row))];
    if (decision !== 'include' || !raw || !Object.keys(before).every(field => raw[field] === before[field])
      || !after.length || after.some(row => !row.content || !row.page || row.record_id !== key && byId.has(row.record_id))
      || JSON.stringify(revisions[key]) !== JSON.stringify(expected)) {
      throw new Error('Unexpected reviewed display ' + key);
    }
  }
  for (const { insect_id: id, source, rows: changes } of audit.reviews) {
    const reference = audit.sources[source].reference;
    const live = (bySpecies.get(id) || []).filter(row => row.reference === reference);
    const approved = changes.filter(entry => entry.decision === 'include');
    if (live.length !== approved.length) throw new Error('Unexpected note count for ' + id + ' / ' + reference);
    for (const { before, after, decision } of changes) {
      const key = (before || after).record_id;
      const actual = byId.get(key);
      if (decision === 'include'
        ? !actual || !after?.page || !after.content || !Object.keys(after).every(field => after[field] === actual[field])
        : actual || after) {
        throw new Error('Unexpected reviewed note ' + key);
      }
    }
  }
}

export function verifyAdultEcologyHosts(root, rows) {
  rows = projectNext33PriorRows(rows, 'hostplants', { root, strict: true });
  const { hosts } = readAdultEcologyAudit(root);
  const byId = new Map(rows.map(row => [row.record_id, row]));
  if (byId.size !== rows.length) throw new Error('Duplicate hostplant id');
  for (const review of hosts.reviews) {
    for (const { before, after, decision } of review.rows) {
      const id = (before || after).record_id;
      const actual = byId.get(id);
      if (decision === 'include'
        ? !actual || !Object.keys(after).every(field => after[field] === actual[field])
        : actual || after || rows.some(row => row.insect_id === before.insect_id
          && row.reference === before.reference && row.plant_name === before.plant_name
          && decision !== 'archive_redundant')) {
        throw new Error('Unexpected reviewed host ' + id);
      }
    }
  }
}

export function priorNoteValues(rows, index, source) {
  const audit = readAdultEcologyAudit();
  const bySpecies = Map.groupBy(rows.filter(r => r[index.reference] === audit.sources[source].reference),
    r => r[index.insect_id]);
  const result = new Map();
  for (const review of audit.reviews.filter(r => r.source === source)) {
    const actual = bySpecies.get(review.insect_id) || [];
    const required = review.rows.filter(change => change.after);
    if (actual.length !== required.length) continue;
    const matches = required.map(({ after }) =>
      actual.find(row => Object.entries(after).every(([key, value]) => row[index[key]] === value)));
    if (matches.includes(undefined)) continue;
    required.forEach(({ before, after }, i) => {
      if (!before) return;
      const prior = [...matches[i]];
      for (const field of Object.keys(after)) prior[index[field]] = before[field];
      result.set(matches[i], prior);
    });
  }
  return row => result.get(row) || row;
}

export function verifyAdultEcologyTaxa(root, rows) {
  rows = projectI4PriorRows(rows, 'insects', { root, strict: true });
  const audit = readAdultEcologyAudit(root);
  const byId = new Map(rows.map(row => [row.insect_id, row]));
  if (byId.size !== rows.length) throw new Error('Duplicate insect id');
  for (const { insect_id: id, name, canonical_id: canonical, rows: changes } of audit.insects.reviews) {
    const [{ before, after }] = changes;
    const live = byId.get(id);
    if (changes.length !== 1 || before.insect_id !== id || before.japanese_name !== name
      || (after ? !live || !Object.keys(after).every(field => after[field] === live[field])
        : live || byId.get(canonical)?.japanese_name !== name)
      || byId.get(canonical || id)?.synonyms?.split(/[;；]/).includes(before.scientific_name)) {
      throw new Error('Unexpected reviewed butterfly ' + id);
    }
  }
}
