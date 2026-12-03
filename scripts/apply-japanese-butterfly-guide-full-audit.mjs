#!/usr/bin/env node

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseCsv, toObjects } from './lib/csvQuality.mjs';
import { auditRowsMatch, readAuditTable, transformAuditTable, classifyAuditActions } from './lib/auditTable.mjs';
import { writeAuditTables } from './lib/writeAuditTables.mjs';
import { loadButterflyMergedTaxonRedirects } from './lib/mergedTaxonRedirects.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_ROOT = process.env.BUTTERFLY_GUIDE_DATA_ROOT
  ? path.resolve(process.env.BUTTERFLY_GUIDE_DATA_ROOT)
  : ROOT;
const AUDIT_PATH = path.join(
  ROOT,
  'data/source_audits/japanese-butterfly-guide-integrity-actions-2026-07-12.json',
);
const CANONICAL_MERGE_PATH = path.join(
  ROOT,
  'data/source_audits/butterfly-canonical-taxonomy-merge-2026-07-12.json',
);
const PHENOLOGY_PATH = path.join(ROOT, 'data/source_audits/adult-phenology-recheck-2026-11-27.csv');
const PHENOLOGY_SHA256 = 'cfcaf5fb2745c1362148349010a4cad6b15eb87310c792d7c316646ce6ca1d12';
const PATHS = {
  insects: path.join(DATA_ROOT, 'normalized_data/insects.csv'),
  hosts: path.join(DATA_ROOT, 'normalized_data/hostplants.csv'),
  notes: path.join(DATA_ROOT, 'normalized_data/general_notes.csv'),
};
const CHECK_ONLY = process.argv.includes('--check');
const unknownArguments = process.argv.slice(2).filter((argument) => argument !== '--check');
if (unknownArguments.length) throw new Error(`Unknown arguments: ${unknownArguments.join(', ')}`);

const SOURCE = '日本産蝶類標準図鑑';
const PDF_SHA256 = '910e84199b94a18ab81071d5c7019655b20c03589eb1e8fbd7d668414eba0c5c';
const AUDIT_SHA256 = '86f9795212cb5eee4c32cd6d9d7932691647158e47aaedf5cfbeec420def0bd9';
const EXPECTED_COUNTS = Object.freeze({
  sourceAccounts: 274,
  currentTaxa: 270,
  nameActions: 21,
  newTaxonActions: 4,
  hostActions: 49,
  noteActions: 38,
  // The canonical-ID addendum removes one duplicate note from species-20436.
  noteRowsAfter: 249,
});
const ALLOWED_ACTIONS = Object.freeze({
  insects: new Set(['update_insect_japanese_name', 'add_insect_taxon']),
  hosts: new Set(['add_hostplant', 'delete_unsupported_hold', 'merge_duplicate', 'move_hostplant']),
  notes: new Set([
    'add_general_note',
    'delete_duplicate_spill',
    'delete_non_biological_date_spill',
    'delete_unsupported_hold',
    'move_general_note',
    'replace_general_note',
    'update_general_note_page',
  ]),
});

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');
const scientificKey = (row) => `${String(row.genus ?? '').trim().toLowerCase()}\u0000${String(row.species ?? '').trim().toLowerCase()}`;

function countByAction(actions) {
  const result = {};
  for (const action of actions) result[action.action] = (result[action.action] || 0) + 1;
  return result;
}

function readAudit() {
  const bytes = fs.readFileSync(AUDIT_PATH);
  const actualHash = sha256(bytes);
  if (actualHash !== AUDIT_SHA256) throw new Error(`Audit ledger SHA-256 mismatch: ${actualHash}`);
  const audit = JSON.parse(bytes);
  if (
    audit.schema_version !== 1
    || audit.generated_at !== '2026-07-12'
    || audit.source?.reference !== SOURCE
    || audit.source?.pdf_pages !== 170
    || audit.source?.audited_main_account_pdf_pages !== '11-164'
    || audit.source?.pdf_sha256 !== PDF_SHA256
    || !audit.source?.evidence_policy?.includes('original page image')
  ) {
    throw new Error('Unexpected butterfly-guide source identity or evidence policy');
  }
  const counts = audit.counts || {};
  if (
    counts.source_accounts !== EXPECTED_COUNTS.sourceAccounts
    || counts.current_taxa !== EXPECTED_COUNTS.currentTaxa
    || counts.name_actions !== EXPECTED_COUNTS.nameActions
    || counts.new_taxon_actions !== EXPECTED_COUNTS.newTaxonActions
    || counts.host_actions !== EXPECTED_COUNTS.hostActions
    || counts.note_actions !== EXPECTED_COUNTS.noteActions
  ) throw new Error('Unexpected butterfly-guide audit coverage profile');

  const actionGroups = {
    insects: [...audit.name_actions, ...audit.new_taxon_actions],
    hosts: audit.host_actions,
    notes: audit.note_actions,
  };
  const actionIds = new Set();
  for (const [tableName, actions] of Object.entries(actionGroups)) {
    if (!Array.isArray(actions)) throw new Error(`Missing ${tableName} actions`);
    const recordIds = new Set();
    for (const action of actions) {
      const recordId = action.before?.record_id
        ?? action.after?.record_id
        ?? action.before?.insect_id
        ?? action.after?.insect_id;
      if (!action.action_id || actionIds.has(action.action_id)) {
        throw new Error(`Invalid or duplicate action_id: ${action.action_id}`);
      }
      if (!recordId || recordIds.has(recordId)) throw new Error(`Duplicate ${tableName} target: ${recordId}`);
      if (!ALLOWED_ACTIONS[tableName].has(action.action)) {
        throw new Error(`${action.action_id}: unsupported action ${action.action}`);
      }
      if (
        action.verification_status !== 'original_image_verified'
        || action.source?.reference !== SOURCE
        || action.source?.pdf_sha256 !== PDF_SHA256
        || !Number.isInteger(action.source?.pdf_page)
      ) throw new Error(`${action.action_id}: incomplete original-image evidence`);
      if (action.action.startsWith('add_') && (action.before !== null || !action.after)) {
        throw new Error(`${action.action_id}: invalid addition shape`);
      }
      if ((action.action.startsWith('delete_') || action.action === 'merge_duplicate') && (!action.before || action.after !== null)) {
        throw new Error(`${action.action_id}: invalid deletion shape`);
      }
      if (action.before && action.after && (action.before.record_id ?? action.before.insect_id) !== (action.after.record_id ?? action.after.insect_id)) {
        throw new Error(`${action.action_id}: stable identifier changed`);
      }
      actionIds.add(action.action_id);
      recordIds.add(recordId);
    }
  }
  const hostCounts = countByAction(actionGroups.hosts);
  const noteCounts = countByAction(actionGroups.notes);
  if (
    hostCounts.add_hostplant !== 43
    || hostCounts.delete_unsupported_hold !== 3
    || hostCounts.merge_duplicate !== 1
    || hostCounts.move_hostplant !== 2
    || noteCounts.add_general_note !== 5
    || noteCounts.delete_unsupported_hold !== 6
    || Object.values(noteCounts).reduce((sum, count) => sum + count, 0) !== EXPECTED_COUNTS.noteActions
  ) throw new Error('Unexpected butterfly-guide action profile');
  for (const action of actionGroups.hosts.filter(({ action }) => action === 'add_hostplant')) {
    if (
      !action.after.plant_name
      || !action.after.plant_family
      || action.after.reference !== SOURCE
      || action.after.observation_type !== '文献'
      || action.after.life_stage !== '幼虫'
    ) throw new Error(`${action.action_id}: incomplete approved host relationship`);
  }
  return { audit, actionGroups };
}

function tablesFromOutputs(outputs) {
  const tables = {};
  for (const [tableName, output] of Object.entries(outputs)) {
    const original = tableName === 'insects'
      ? { filePath: PATHS.insects, idColumn: 'insect_id' }
      : tableName === 'hosts'
        ? { filePath: PATHS.hosts, idColumn: 'record_id' }
        : { filePath: PATHS.notes, idColumn: 'record_id' };
    const parsed = parseCsv(output);
    const rows = toObjects(parsed);
    const byId = new Map();
    for (const row of rows) {
      const id = row[original.idColumn];
      if (!id || byId.has(id)) throw new Error(`${tableName} output has blank or duplicate ID: ${id}`);
      byId.set(id, row);
    }
    tables[tableName] = { ...original, source: output, parsed, rows, byId };
  }
  return tables;
}

function recognizeLaterNotes(actions, notes) {
  const rechecks = readAuditTable(PHENOLOGY_PATH, 'record_id');
  if (sha256(rechecks.source) !== PHENOLOGY_SHA256) throw new Error('Phenology recheck ledger SHA-256 mismatch');
  return actions.map((action) => {
    const previous = action.after;
    const review = rechecks.byId.get(previous?.record_id);
    if (!review || review.decision !== 'update' || review.source !== SOURCE
      || previous.reference !== review.source || previous.insect_id !== review.insect_id
      || previous.content !== review.before || previous.page !== review.old_page
      || previous.note_type !== review.old_type) return action;
    const revised = { ...previous, content: review.after, page: review.printed_page, note_type: review.new_type };
    // Only recognize a completed later correction. Pending July actions still apply their original snapshots.
    if (!auditRowsMatch(notes.byId.get(previous.record_id), revised, notes.parsed.header)) return action;
    return { ...action, after: revised };
  });
}

function validateResult(outputs, actionGroups, expectedSourceHostCount) {
  const tables = tablesFromOutputs(outputs);
  const remaining = classifyAuditActions(actionGroups, tables).find(({ state }) => state !== 'applied');
  if (remaining) throw new Error(`${remaining.action.action_id}: prospective output is not fully applied`);

  for (const action of actionGroups.insects.filter(({ action }) => action === 'add_insect_taxon')) {
    const key = scientificKey(action.after);
    const matches = tables.insects.rows.filter((row) => scientificKey(row) === key);
    if (matches.length !== 1 || matches[0].insect_id !== action.after.insect_id) {
      throw new Error(`${action.action_id}: new scientific binomial collides`);
    }
  }
  for (const row of [...tables.hosts.rows, ...tables.notes.rows]) {
    if (!tables.insects.byId.has(row.insect_id)) throw new Error(`orphan relationship: ${row.record_id} -> ${row.insect_id}`);
  }
  const [canonicalMerge] = loadButterflyMergedTaxonRedirects(CANONICAL_MERGE_PATH);
  if (
    !tables.insects.byId.has(canonicalMerge.canonicalId)
    || tables.insects.byId.has(canonicalMerge.duplicateId)
    || tables.hosts.rows.some((row) => row.insect_id === canonicalMerge.duplicateId)
    || tables.notes.rows.some((row) => row.insect_id === canonicalMerge.duplicateId)
  ) throw new Error('butterfly canonical-ID addendum is not fully applied');
  const sourceHosts = tables.hosts.rows.filter((row) => row.reference === SOURCE);
  const sourceNotes = tables.notes.rows.filter((row) => row.reference === SOURCE);
  if (sourceHosts.length !== expectedSourceHostCount) {
    throw new Error(`unexpected approved host count: ${sourceHosts.length}`);
  }
  if (sourceNotes.length !== EXPECTED_COUNTS.noteRowsAfter) {
    throw new Error(`unexpected approved note count: ${sourceNotes.length}`);
  }
  for (const action of actionGroups.hosts.filter(({ action }) => action === 'add_hostplant')) {
    const row = tables.hosts.byId.get(action.after.record_id);
    if (!row?.plant_name || !row?.plant_family) {
      throw new Error(`${action.action_id}: added host has a blank plant name or family`);
    }
  }
  for (const removedId of ['note-1005003', 'note-1005122', 'note-1005017', 'note-1005137', 'note-1005105', 'note-1005110']) {
    if (tables.notes.byId.has(removedId)) throw new Error(`unsafe held note remains public-ready: ${removedId}`);
  }
  return tables;
}

const { actionGroups: originalActions } = readAudit();
const tables = {
  insects: readAuditTable(PATHS.insects, 'insect_id'),
  hosts: readAuditTable(PATHS.hosts, 'record_id'),
  notes: readAuditTable(PATHS.notes, 'record_id'),
};
const actionGroups = { ...originalActions, notes: recognizeLaterNotes(originalActions.notes, tables.notes) };
const states = classifyAuditActions(actionGroups, tables);
const conflict = states.find(({ state }) => state === 'conflict');
if (conflict) throw new Error(`${conflict.action.action_id}: ${conflict.reason}`);
const pending = states.filter(({ state }) => state === 'pending');
const applied = states.filter(({ state }) => state === 'applied');
if (pending.length && applied.length) {
  throw new Error(`Partial audit state is not allowed: pending=${pending.length}, applied=${applied.length}`);
}

const outputs = Object.fromEntries(Object.entries(tables).map(([tableName, table]) => [
  tableName,
  transformAuditTable(table, pending.filter((state) => state.tableName === tableName)),
]));
// Later source audits can add or remove hosts independently of this audit.
const sourceHostsBefore = tables.hosts.rows.filter((row) => row.reference === SOURCE).length;
const hostCountDelta = pending.filter(({ tableName }) => tableName === 'hosts')
  .reduce((delta, { action }) => (
    delta + Number(action.after?.reference === SOURCE) - Number(action.before?.reference === SOURCE)
  ), 0);
validateResult(outputs, actionGroups, sourceHostsBefore + hostCountDelta);

if (!CHECK_ONLY) writeAuditTables(tables, outputs);
console.log(JSON.stringify({
  mode: CHECK_ONLY ? 'check' : 'apply',
  state: pending.length ? 'pending' : 'applied',
  changed: CHECK_ONLY ? 0 : pending.length,
  would_change: pending.length > 0,
  pending: pending.length,
  already_applied: applied.length,
  action_counts: {
    insects: actionGroups.insects.length,
    hosts: actionGroups.hosts.length,
    notes: actionGroups.notes.length,
  },
}, null, 2));
