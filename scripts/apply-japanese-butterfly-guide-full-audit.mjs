#!/usr/bin/env node

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseCsv, serializeField, toObjects } from './lib/csvQuality.mjs';
import { readAdultEcologyAudit } from './lib/adultEcologyHistory.mjs';
import { butterflyNoteHistory } from './lib/decemberNoteHistory.mjs';
import { beforeButterflyLarvaeRaw } from './lib/shirozuHara.mjs';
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
const HOST_NAME_AUDIT_PATH = path.join(ROOT, 'reports/host-name-audit-2026-12-04/decisions.json');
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
const phenologyAudit = path.join(ROOT, 'data/source_audits/adult-phenology-recheck-2026-11-27.csv');
const reviewedPhenology = new Map(toObjects(parseCsv(fs.readFileSync(phenologyAudit, 'utf8')))
  .filter((row) => row.source === SOURCE && row.decision === 'update')
  .map((row) => [row.record_id, row]));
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
const plainRow = (row, columns) => Object.fromEntries(columns.map((column) => [column, row?.[column] ?? '']));
const equal = (left, right) => JSON.stringify(left) === JSON.stringify(right);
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

function readTable(filePath, idColumn) {
  const source = fs.readFileSync(filePath, 'utf8');
  const parsed = parseCsv(source);
  if (!parsed.header.includes(idColumn)) throw new Error(`${path.basename(filePath)} is missing ${idColumn}`);
  const rows = toObjects(parsed);
  const byId = new Map();
  for (const row of rows) {
    const id = row[idColumn];
    if (!id || byId.has(id)) throw new Error(`${path.basename(filePath)} has blank or duplicate ${idColumn}: ${id}`);
    byId.set(id, row);
  }
  const separators = new Set(parsed.records.map((record) => record.eol).filter(Boolean));
  if (separators.size > 1) throw new Error(`${path.basename(filePath)} has mixed record separators`);
  return {
    filePath,
    idColumn,
    source,
    parsed,
    rows,
    byId,
    eol: separators.values().next().value || '\n',
  };
}

// The current source-backed authorship correction is an exact successor of
// these two already-applied July name actions. Preserve the sealed July
// values; only accept the fully authenticated successor row as applied.
function additionalInsectSuccessors() {
  const raw=fs.readFileSync(path.join(ROOT,'data/source_audits/additional-original-insects-2026-12-23.json'));
  if (sha256(raw) !== '78e587a621c7502c3ce681d5a54ae1ec5d0aa3dabf8b89c3ef5a0b2b7ee05c9c') throw new Error('Additional insect ledger changed');
  const ledger=JSON.parse(raw);
  if (ledger.base_commit !== '06c02e8e0961b0534809b9a7434b231c58c8a457' || ledger.changes.length !== 47 || new Set(ledger.changes.map(c=>c.id)).size !== 47) throw new Error('Invalid additional insect ledger');
  const ids=new Set(['species-20329','species-20434']);
  const selected=ledger.changes.filter(c=>ids.has(c.id));
  if(selected.length !== ids.size || selected.some(c=>!c.evidence || c.id!==c.before.insect_id || c.id!==c.after.insect_id)) throw new Error('Invalid butterfly name successor');
  return new Map(selected.map(c=>[c.id,c]));
}
const additionalInsects=additionalInsectSuccessors();
// 既存の名称変更に続いた亜科和名の校正も、校正前後が両方一致する場合だけ認める。
const reviewedSubfamily = readAdultEcologyAudit().insects.reviews
  .find(row => row.insect_id === 'species-20401').rows[0];
function classifyAction(action, table) {
  const id = action.before?.[table.idColumn] ?? action.after?.[table.idColumn];
  const current = table.byId.get(id);
  const before = action.before ? plainRow(action.before, table.parsed.header) : null;
  const after = action.after ? plainRow(action.after, table.parsed.header) : null;
  const actual = current ? plainRow(current, table.parsed.header) : null;
  if (!before) {
    if (!current) return { action, state: 'pending' };
    if (equal(actual, after)) return { action, state: 'applied' };
    return { action, state: 'conflict', reason: `addition target ${id} collides` };
  }
  if (!after) {
    if (equal(actual, before)) return { action, state: 'pending' };
    if (!current) return { action, state: 'applied' };
    return { action, state: 'conflict', reason: `deletion target ${id} drifted` };
  }
  if (equal(actual, before)) return { action, state: 'pending' };
  if (equal(actual, after)) return { action, state: 'applied' };
  if (table.idColumn === 'insect_id' && id === reviewedSubfamily.before.insect_id
    && equal(after, reviewedSubfamily.before) && equal(actual, reviewedSubfamily.after)) {
    return { action, state: 'applied' };
  }
  if (table.idColumn==='insect_id' && additionalInsects.has(id)) {
    const successor=additionalInsects.get(id);
    if (equal(after,successor.before) && equal(actual,successor.after)) return { action, state: 'applied' };
  }
  const review = reviewedPhenology.get(id);
  if (review && review.insect_id === after.insect_id && review.source === after.reference
    && review.before === after.content && review.old_type === after.note_type && review.old_page === after.page) {
    const updated = { ...after, content: review.after, note_type: review.new_type, page: review.printed_page };
    if (equal(actual, updated)) return { action, state: 'applied' };
  }
  return { action, state: 'conflict', reason: `patch target ${id} drifted` };
}

function classifyAll(actionGroups, tables) {
  const result = [];
  const history = butterflyNoteHistory(tables.notes.rows);
  for (const tableName of Object.keys(actionGroups)) {
    const table = tables[tableName];
    // Classify July actions against the authenticated snapshot only. Neither
    // the current data nor the prospective output is populated from this map.
    let view = table;
    if (tableName === 'notes' && history) {
      view = { ...table, byId: new Map([...table.byId, ...history.prior]) };
    } else if (tableName === 'hosts' && table.rows.some(row => row.record_id.startsWith('host-shirozu-hara-'))) {
      // ホシミスジの5行は白水（2006）p.234で再確認した幼虫発見記録。
      // 変更後のCSV全体と照合台帳が一致した場合だけ、7月の検査に元の行を渡す。
      const prior = beforeButterflyLarvaeRaw('normalized_data/hostplants.csv', table.source, { strict: true });
      view = { ...table, byId: new Map(toObjects(parseCsv(prior)).map(row => [row.record_id, row])) };
    }
    for (const action of actionGroups[tableName]) {
      result.push({ tableName, ...classifyAction(action, view) });
    }
  }
  return result;
}

function transformTable(table, pendingStates) {
  const indexes = Object.fromEntries(table.parsed.header.map((column, index) => [column, index]));
  const replacements = [];
  const additions = [];
  for (const { action } of pendingStates) {
    const id = action.before?.[table.idColumn] ?? action.after?.[table.idColumn];
    const current = table.byId.get(id);
    if (!action.before) {
      additions.push(table.parsed.header.map((column) => serializeField(action.after[column] ?? '')).join(','));
      continue;
    }
    const record = current && table.parsed.records[current.__recordIndex];
    if (!record) throw new Error(`${action.action_id}: target disappeared during transform`);
    if (!action.after) {
      replacements.push({ start: record.start, end: record.end, value: '' });
      continue;
    }
    for (const column of table.parsed.header) {
      if ((action.before[column] ?? '') === (action.after[column] ?? '')) continue;
      const fieldIndex = indexes[column];
      const [start, end] = record.ranges[fieldIndex];
      replacements.push({ start, end, value: serializeField(action.after[column] ?? '') });
    }
  }
  replacements.sort((left, right) => right.start - left.start);
  let output = table.source;
  for (const replacement of replacements) {
    output = output.slice(0, replacement.start) + replacement.value + output.slice(replacement.end);
  }
  if (additions.length) {
    if (output && !output.endsWith('\n') && !output.endsWith('\r')) output += table.eol;
    output += `${additions.join(table.eol)}${table.eol}`;
  }
  return output;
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

function validateResult(outputs, actionGroups, expectedSourceHostCount) {
  const tables = tablesFromOutputs(outputs);
  const remaining = classifyAll(actionGroups, tables).find(({ state }) => state !== 'applied');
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
  const laterNotes = JSON.parse(fs.readFileSync(HOST_NAME_AUDIT_PATH, 'utf8')).filter(
    ({ file, before, after }) => file === 'general_notes.csv' && before === null && after?.reference === SOURCE,
  );
  let expectedSourceNotes = EXPECTED_COUNTS.noteRowsAfter;
  for (const { id, after } of laterNotes) {
    const actual = tables.notes.byId.get(id);
    if (!actual) continue;
    const columns = tables.notes.parsed.header;
    if (!equal(plainRow(actual, columns), plainRow(after, columns))) {
      throw new Error(`${id}: later approved source note drifted`);
    }
    expectedSourceNotes += 1;
  }
  // Only digest-verified later archives and splits affect the historic count.
  const sourceHistory = butterflyNoteHistory(tables.notes.rows);
  if (sourceHistory?.archivedDuplicate) expectedSourceNotes -= 1;
  if (sourceHistory) expectedSourceNotes += sourceHistory.reviewedDelta;
  if (sourceNotes.length !== expectedSourceNotes) {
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

function writeAllAtomically(outputs) {
  const entries = Object.entries(outputs).filter(([tableName, output]) => {
    const target = PATHS[tableName];
    return fs.readFileSync(target, 'utf8') !== output;
  });
  if (!entries.length) return;
  const staged = [];
  const backups = [];
  try {
    for (const [tableName, output] of entries) {
      const target = PATHS[tableName];
      const temporary = `${target}.butterfly-audit-${process.pid}.tmp`;
      fs.writeFileSync(temporary, output, 'utf8');
      staged.push({ tableName, target, temporary });
    }
    for (const item of staged) {
      const backup = `${item.target}.butterfly-audit-${process.pid}.bak`;
      fs.renameSync(item.target, backup);
      backups.push({ target: item.target, backup });
      fs.renameSync(item.temporary, item.target);
    }
    for (const { backup } of backups) fs.unlinkSync(backup);
  } catch (error) {
    for (const { target, backup } of backups.reverse()) {
      if (fs.existsSync(target)) fs.unlinkSync(target);
      if (fs.existsSync(backup)) fs.renameSync(backup, target);
    }
    for (const { temporary } of staged) if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
    throw error;
  }
}

const { actionGroups } = readAudit();
const tables = {
  insects: readTable(PATHS.insects, 'insect_id'),
  hosts: readTable(PATHS.hosts, 'record_id'),
  notes: readTable(PATHS.notes, 'record_id'),
};
const states = classifyAll(actionGroups, tables);
const conflict = states.find(({ state }) => state === 'conflict');
if (conflict) throw new Error(`${conflict.action.action_id}: ${conflict.reason}`);
const pending = states.filter(({ state }) => state === 'pending');
const applied = states.filter(({ state }) => state === 'applied');
if (pending.length && applied.length) {
  throw new Error(`Partial audit state is not allowed: pending=${pending.length}, applied=${applied.length}`);
}

const outputs = Object.fromEntries(Object.entries(tables).map(([tableName, table]) => [
  tableName,
  transformTable(table, pending.filter((state) => state.tableName === tableName)),
]));
// Later source audits can add or remove hosts independently of this audit.
const sourceHostsBefore = tables.hosts.rows.filter((row) => row.reference === SOURCE).length;
const hostCountDelta = pending.filter(({ tableName }) => tableName === 'hosts')
  .reduce((delta, { action }) => (
    delta + Number(action.after?.reference === SOURCE) - Number(action.before?.reference === SOURCE)
  ), 0);
validateResult(outputs, actionGroups, sourceHostsBefore + hostCountDelta);

if (!CHECK_ONLY) writeAllAtomically(outputs);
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
