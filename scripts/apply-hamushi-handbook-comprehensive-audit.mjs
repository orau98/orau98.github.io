#!/usr/bin/env node
import { projectCryptocephalusScopeRaw } from './lib/cryptocephalusScopeHistory.mjs';
import { readRole15Audit } from './lib/role15History.mjs';
import { plantNameAuditPath, readPlantNameAudit } from './lib/plantNameHistory.mjs';
import { readAdultEcologyAudit } from './lib/adultEcologyHistory.mjs';
import { projectExactCitationPredecessor } from './lib/sayabaneSourceHistory.mjs';

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseCsv, serializeField, toObjects } from './lib/csvQuality.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_ROOT = process.env.HAMUSHI_HANDBOOK_DATA_ROOT
  ? path.resolve(process.env.HAMUSHI_HANDBOOK_DATA_ROOT)
  : ROOT;
const AUDIT_PATH = path.join(
  ROOT,
  'data/source_audits/hamushi-handbook-comprehensive-audit-2026-07-12.json',
);
const CANONICAL_MERGE_PATH = path.join(
  ROOT,
  'data/source_audits/leaf-beetle-canonical-taxonomy-merge-2026-07-12.json',
);
const HOST_NAME_AUDIT_PATH = path.join(ROOT, 'reports/host-name-audit-2026-12-04/decisions.json');
const EXACT_HHB_SUCCESSOR_PATH = path.join(ROOT, 'data/source_audits/eighteenth-hhb-roles-archive-2026-12-26.json');
const EXACT_HHB_SUCCESSOR_SHA256 = '56a218942cb7a0841c784334dad3fa46972fed17d6a189ebf937d98a4035e4b4';
const TWENTIETH_SUCCESSOR_PATH = path.join(ROOT, 'data/source_audits/twentieth-takizawa-hhb-roles-2026-12-26.json');
const TWENTIETH_SUCCESSOR_SHA256 = '078a1062250390a348790e716fa41bb19fe8209e108b1d52d323423a79201211';
const TWENTY_FIRST_SUCCESSOR_PATH = path.join(ROOT, 'data/source_audits/twenty-first-source-role-refinement-2026-12-26.json');
const TWENTY_FIRST_SUCCESSOR_SHA256 = '19d1678aefafcc394d59ebdc9ce6fd2ba5754b2829eb5b7a7c4c9afc9314a695';
const PATHS = {
  hostplants: path.join(DATA_ROOT, 'normalized_data/hostplants.csv'),
  general_notes: path.join(DATA_ROOT, 'normalized_data/general_notes.csv'),
};
const CHECK_ONLY = process.argv.includes('--check');
const unknownArguments = process.argv.slice(2).filter((argument) => argument !== '--check');
if (unknownArguments.length) throw new Error(`Unknown arguments: ${unknownArguments.join(', ')}`);

const SOURCE = 'ハムシハンドブック';
const AUDIT_SHA256 = '22e6fbca2462eee16f76de4e3df301277ba43152e286f43e36ba9f566abbaa68';
const CANONICAL_MERGE_SHA256 = '54640b5efb70df438e1629871e36f5dfb8d57a4c2bea8536c149b3e1f25898a6';
const DOWNSTREAM_HOST_ACTION_IDS = Object.freeze([
  'LBCM-HOST-UPDATE-hostplant-hhb-audit-20260712-0100',
  'LBCM-HOST-UPDATE-hostplant-hhb-audit-20260712-0101',
  'LBCM-HOST-UPDATE-hostplant-hhb-audit-20260712-0102',
  'LBCM-HOST-UPDATE-hostplant-hhb-audit-20260712-0103',
]);
const EXPECTED = Object.freeze({
  sourceAccounts: 203,
  currentHostRows: 406,
  currentNoteRows: 270,
  hostActions: 156,
  noteActions: 280,
});
const ALLOWED_ACTIONS = Object.freeze({
  hostplants: new Set([
    'add_hostplant',
    'correct_host_spelling',
    'delete_source_spill',
    'move_hostplant',
    'update_geographic_scope',
  ]),
  general_notes: new Set([
    'add_general_note',
    'delete_synthetic_source_spill',
    'move_and_verify_general_note',
    'replace_general_note',
    'verify_general_note_provenance',
  ]),
});

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');
const plainRow = (row, columns) => Object.fromEntries(columns.map((column) => [column, row?.[column] ?? '']));
const equal = (left, right) => JSON.stringify(left) === JSON.stringify(right);

function readAudit() {
  const bytes = fs.readFileSync(AUDIT_PATH);
  const actualHash = sha256(bytes);
  if (actualHash !== AUDIT_SHA256) throw new Error(`Audit ledger SHA-256 mismatch: ${actualHash}`);
  const audit = JSON.parse(bytes);
  if (
    audit.source?.reference !== SOURCE
    || audit.source?.year !== 2014
    || audit.source?.original_files?.length !== 44
    || audit.counts?.source_accounts !== EXPECTED.sourceAccounts
    || audit.counts?.current_source_host_rows !== EXPECTED.currentHostRows
    || audit.counts?.current_source_note_rows !== EXPECTED.currentNoteRows
    || audit.host_actions?.length !== EXPECTED.hostActions
    || audit.note_actions?.length !== EXPECTED.noteActions
  ) throw new Error('Unexpected handbook audit identity or coverage profile');

  const actionGroups = {
    hostplants: audit.host_actions,
    general_notes: audit.note_actions,
  };
  const actionIds = new Set();
  for (const [tableName, actions] of Object.entries(actionGroups)) {
    const recordIds = new Set();
    for (const action of actions) {
      const recordId = action.before?.record_id ?? action.after?.record_id;
      if (!action.action_id || actionIds.has(action.action_id)) {
        throw new Error(`Invalid or duplicate action_id: ${action.action_id}`);
      }
      if (!recordId || recordIds.has(recordId)) {
        throw new Error(`Invalid or duplicate ${tableName} target: ${recordId}`);
      }
      if (!ALLOWED_ACTIONS[tableName].has(action.action)) {
        throw new Error(`${action.action_id}: unsupported action ${action.action}`);
      }
      if (
        action.table !== tableName
        || action.verification_status !== 'original_image_verified'
        || action.source?.reference !== SOURCE
        || !Number.isInteger(action.source?.printed_page)
        || action.source.printed_page < 12
        || action.source.printed_page > 99
        || !/^[a-f0-9]{64}$/u.test(action.source?.original_file_sha256 ?? '')
      ) throw new Error(`${action.action_id}: incomplete original-image evidence`);
      if (action.action.startsWith('add_') && (action.before !== null || !action.after)) {
        throw new Error(`${action.action_id}: invalid addition shape`);
      }
      if (action.action.startsWith('delete_') && (!action.before || action.after !== null)) {
        throw new Error(`${action.action_id}: invalid deletion shape`);
      }
      if (
        action.before
        && action.after
        && action.before.record_id !== action.after.record_id
      ) throw new Error(`${action.action_id}: stable record_id changed`);
      actionIds.add(action.action_id);
      recordIds.add(recordId);
    }
  }
  return { audit, actionGroups };
}

function readDownstreamCanonicalRows(actionGroups) {
  const bytes = fs.readFileSync(CANONICAL_MERGE_PATH);
  const actualHash = sha256(bytes);
  if (actualHash !== CANONICAL_MERGE_SHA256) {
    throw new Error(`Canonical-merge ledger SHA-256 mismatch: ${actualHash}`);
  }
  const audit = JSON.parse(bytes);
  if (
    audit.audit_name !== 'ハムシ科重複分類群の正準ID統合監査'
    || audit.counts?.mappings !== 13
    || audit.counts?.total_actions !== 48
  ) throw new Error('Unexpected downstream canonical-merge audit identity');

  const handbookAdditions = new Map(actionGroups.hostplants
    .filter(({ action }) => action === 'add_hostplant')
    .map((action) => [action.after.record_id, action.after]));
  const expectedActionIds = new Set(DOWNSTREAM_HOST_ACTION_IDS);
  const downstreamActions = audit.host_actions.filter(({ action_id: actionId }) => (
    expectedActionIds.has(actionId)
  ));
  if (
    downstreamActions.length !== expectedActionIds.size
    || downstreamActions.some(({ action_id: actionId }) => !expectedActionIds.has(actionId))
  ) throw new Error('Downstream handbook host merge coverage is incomplete');

  const downstreamAfterByRecord = new Map();
  for (const action of downstreamActions) {
    const recordId = action.before?.record_id;
    const handbookAfter = handbookAdditions.get(recordId);
    if (
      action.action !== 'merge_host_pair'
      || !handbookAfter
      || !equal(action.before, handbookAfter)
      || action.after?.record_id !== recordId
      || !String(action.after.reference || '').split(';').map((value) => value.trim()).includes(SOURCE)
    ) throw new Error(`${action.action_id}: invalid downstream handbook merge`);
    downstreamAfterByRecord.set(recordId, action.after);
  }
  const hostActions = new Map(actionGroups.hostplants
    .filter(({ after }) => after)
    .map(({ after }) => [after.record_id, after]));
  const decisions = JSON.parse(fs.readFileSync(HOST_NAME_AUDIT_PATH, 'utf8'));
  for (const { file, id, before, after } of decisions) {
    if (file !== 'hostplants.csv' || !hostActions.has(id) || !after) continue;
    const preceding = downstreamAfterByRecord.get(id) ?? hostActions.get(id);
    if (!Object.entries(before).every(([key, value]) => preceding[key] === value)) {
      throw new Error(`${id}: host-name decision does not match the handbook migration`);
    }
    downstreamAfterByRecord.set(id, { ...preceding, ...after });
  }
  const successorBytes = fs.readFileSync(EXACT_HHB_SUCCESSOR_PATH);
  if (sha256(successorBytes) !== EXACT_HHB_SUCCESSOR_SHA256) throw new Error('Exact HHB successor ledger SHA-256 mismatch');
  const successor = JSON.parse(successorBytes);
  const expected = successor.changes.filter(({ id }) => hostActions.has(id));
  if (expected.length !== 11) throw new Error('Exact HHB successor overlap mismatch');
  for (const { id, before, after } of expected) {
    const preceding = downstreamAfterByRecord.get(id) ?? hostActions.get(id);
    if (!equal(preceding, before) || !after || after.record_id !== id) throw new Error(`${id}: exact HHB successor does not match handbook migration`);
    downstreamAfterByRecord.set(id, after);
  }
  const twentiethBytes = fs.readFileSync(TWENTIETH_SUCCESSOR_PATH);
  if (sha256(twentiethBytes) !== TWENTIETH_SUCCESSOR_SHA256) throw new Error('Exact twentieth successor ledger SHA-256 mismatch');
  const twice = JSON.parse(twentiethBytes).tables.hostplants.rows.filter(({ id }) => hostActions.has(id));
  if (twice.length !== 12) throw new Error('Exact twentieth handbook successor overlap mismatch');
  for (const { id, before, after } of twice) {
    const preceding = downstreamAfterByRecord.get(id) ?? hostActions.get(id);
    if (!equal(preceding, before) || !after || after.record_id !== id) throw new Error(`${id}: exact twentieth successor does not match handbook migration`);
    downstreamAfterByRecord.set(id, after);
  }
  const twentyFirstBytes = fs.readFileSync(TWENTY_FIRST_SUCCESSOR_PATH);
  if (sha256(twentyFirstBytes) !== TWENTY_FIRST_SUCCESSOR_SHA256) throw new Error('Exact twenty-first successor ledger SHA-256 mismatch');
  const thrice = JSON.parse(twentyFirstBytes).tables.hostplants.rows.filter(({ id }) => hostActions.has(id));
  if (!equal(thrice.map(({id})=>id).sort(), [94,95,96,97,98,99].map(n=>'hostplant-hhb-audit-20260712-'+String(n).padStart(4,'0')))) throw new Error('Exact twenty-first handbook successor overlap mismatch');
  for (const { id, before, after } of thrice) {
    const preceding = downstreamAfterByRecord.get(id) ?? hostActions.get(id);
    if (!equal(preceding, before) || !after || after.record_id !== id) throw new Error(`${id}: exact twenty-first successor does not match handbook migration`);
    downstreamAfterByRecord.set(id, after);
  }
  // One exact 2026-12-27 source-role correction overlaps the historical
  // handbook actions. Recognize its reviewed successor without restoring it.
  const role15 = readRole15Audit(ROOT).rows.filter(({ id }) => hostActions.has(id));
  if (!equal(role15.map(({ id }) => id), ['hostplant-hhb-audit-20260712-0090'])) {
    throw new Error('Exact role15 handbook successor overlap mismatch');
  }
  for (const { id, before, after } of role15) {
    const preceding = downstreamAfterByRecord.get(id) ?? hostActions.get(id);
    if (!equal(preceding, before) || !after || after.record_id !== id) {
      throw new Error(id + ': exact role15 successor does not match handbook migration');
    }
    downstreamAfterByRecord.set(id, after);
  }
  // Pages 27 and 37 give species-level records. Pages 31 and 81
  // also needed a narrower reading of the plant and observation fields.
  const hosts = readPlantNameAudit(ROOT).records.filter(row => hostActions.has(row.record_id));
  const handbookId = n => 'hostplant-hhb-audit-20260712-' + String(n).padStart(4, '0');
  const expectedIds = [
    ...[6955, 6958, 6961, 6967, 7146, 7147, 7236].map(n => 'hostplant-' + String(n).padStart(6, '0')),
    ...[16, 17, 18, 19, 35, 36, 105, 106, 114, 115, 116, 117, 118, 119, 120, 121, 122, 123, 124].map(handbookId),
  ];
  const revisedNames = new Map([
    ['hostplant-007236', ['タケ', '', 'タケ類', 'イネ科']],
    ...[115, 117, 119, 121].map(n => [handbookId(n), ['シイ', 'ブナ科', 'シイ類', 'ブナ科']]),
  ]);
  if (!equal(hosts.map(row => row.record_id).sort(), expectedIds)) {
    throw new Error('Exact handbook successor overlap mismatch ' + hosts.map(row => row.record_id).join(','));
  }
  for (const { record_id: id, original, reviewed } of hosts) {
    const preceding = downstreamAfterByRecord.get(id) ?? hostActions.get(id);
    const samePlant = revisedNames.has(id)
      ? equal([original.plant_name, original.plant_family, reviewed?.plant_name, reviewed?.plant_family], revisedNames.get(id))
      : original.plant_name === reviewed?.plant_name && original.plant_family === reviewed?.plant_family;
    if (!equal(preceding, original) || reviewed?.record_id !== id ||
        !samePlant || original.insect_id !== reviewed.insect_id || original.reference !== reviewed.reference) {
      throw new Error(id + ': exact host successor does not match handbook migration');
    }
    downstreamAfterByRecord.set(id, reviewed);
  }
  return downstreamAfterByRecord;
}

function readTable(filePath) {
  const source = projectCryptocephalusScopeRaw('normalized_data/'+path.basename(filePath),fs.readFileSync(filePath, 'utf8'));
  const parsed = parseCsv(source);
  if (!parsed.header.includes('record_id')) throw new Error(`${path.basename(filePath)} is missing record_id`);
  const rows = toObjects(parsed);
  const byId = new Map();
  for (const row of rows) {
    if (!row.record_id || byId.has(row.record_id)) {
      throw new Error(`${path.basename(filePath)} has blank or duplicate record_id: ${row.record_id}`);
    }
    byId.set(row.record_id, row);
  }
  const separators = new Set(parsed.records.map((record) => record.eol).filter(Boolean));
  if (separators.size > 1) throw new Error(`${path.basename(filePath)} has mixed record separators`);
  return {
    filePath,
    source,
    parsed,
    rows,
    byId,
    eol: separators.values().next().value || '\n',
  };
}

function classifyAction(action, table, downstreamAfterByRecord) {
  const id = action.before?.record_id ?? action.after?.record_id;
  const current = table.byId.get(id);
  const before = action.before ? plainRow(action.before, table.parsed.header) : null;
  const after = action.after ? plainRow(action.after, table.parsed.header) : null;
  const actual = current ? projectExactCitationPredecessor(plainRow(current, table.parsed.header)) : null;
  const downstreamAfter = downstreamAfterByRecord.get(id);
  if (downstreamAfter && equal(actual, plainRow(downstreamAfter, table.parsed.header))) {
    return { action, state: 'applied_downstream' };
  }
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
  return { action, state: 'conflict', reason: `patch target ${id} drifted` };
}

function transformTable(table, pendingStates) {
  const indexes = Object.fromEntries(table.parsed.header.map((column, index) => [column, index]));
  const replacements = [];
  const additions = [];
  for (const { action } of pendingStates) {
    const id = action.before?.record_id ?? action.after?.record_id;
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
      const [start, end] = record.ranges[indexes[column]];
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

function validateOutput(tableName, output, table, pendingStates) {
  const parsed = parseCsv(output);
  const rows = toObjects(parsed);
  const ids = new Set();
  for (const row of rows) {
    if (!row.record_id || ids.has(row.record_id)) {
      throw new Error(`${tableName} output has blank or duplicate record_id: ${row.record_id}`);
    }
    ids.add(row.record_id);
  }
  const sourceCount = rows.filter((row) => row.reference === SOURCE).length;
  const sourceCountBefore = table.rows.filter((row) => row.reference === SOURCE).length;
  const expected = sourceCountBefore + pendingStates.reduce((delta, { action }) => (
    delta
    + (action.after?.reference === SOURCE ? 1 : 0)
    - (action.before?.reference === SOURCE ? 1 : 0)
  ), 0);
  if (sourceCount !== expected) {
    throw new Error(`${tableName} source-row count mismatch: ${sourceCount} != ${expected}`);
  }
  return rows;
}

function atomicWrite(outputs) {
  const temporary = [];
  try {
    for (const [tableName, output] of Object.entries(outputs)) {
      const target = PATHS[tableName];
      const temp = `${target}.hamushi-handbook-${process.pid}.tmp`;
      fs.writeFileSync(temp, output, 'utf8');
      temporary.push([temp, target]);
    }
    for (const [temp, target] of temporary) fs.renameSync(temp, target);
  } finally {
    for (const [temp] of temporary) {
      if (fs.existsSync(temp)) fs.unlinkSync(temp);
    }
  }
}

const { actionGroups } = readAudit();
const downstreamAfterByRecord = readDownstreamCanonicalRows(actionGroups);
const tables = {
  hostplants: readTable(PATHS.hostplants),
  general_notes: readTable(PATHS.general_notes),
};
// 冊子54頁は種全体の記述。亜種別の4行を外した後継版であることを、
// 台帳・元行・3項目の表示と正規化CSVで確認してから、当時の追加2件を照合する。
function archivedSubspeciesRows() {
  const file = path.join(DATA_ROOT, 'normalized_data/general_note_display_revisions.json');
  if (!fs.existsSync(file)) return new Set();
  const display = JSON.parse(fs.readFileSync(file, 'utf8'));
  const audit = readAdultEcologyAudit(ROOT);
  const projected = audit.display_reviews.filter(row => row.source === 'hhb54');
  const changes = audit.hosts.reviews.filter(row => row.source === 'hhb54').flatMap(r => r.rows);
  if (projected.length !== 3 || changes.length !== 4) throw new Error('Unexpected HHB 54 audit');
  if (!projected.some(({ before }) => Object.hasOwn(display, before.record_id))) return new Set();
  for (const { before, after } of projected) {
    const raw = tables.general_notes.byId.get(before.record_id);
    if (!raw || !equal(plainRow(raw, tables.general_notes.parsed.header), before)
      || !equal(display[before.record_id], [Object.values(before).slice(1), after.map(row => Object.values(row))])) {
      throw new Error('Invalid HHB 54 display ' + before.record_id);
    }
  }
  const archived = new Set();
  for (const { before, after, decision } of changes) {
    if (after || decision !== 'archive_unsupported' || before.reference !== SOURCE
      || tables.hostplants.byId.has(before.record_id)
      || tables.hostplants.rows.some(row => row.insect_id === before.insect_id
        && row.plant_name === before.plant_name && row.reference === SOURCE)) {
      throw new Error('Unexpected HHB subspecies record ' + before.record_id);
    }
    const old = actionGroups.hostplants.find(action => action.after?.record_id === before.record_id);
    if (!old) continue;
    if (old.before || !equal(old.after, before)) throw new Error('Invalid prior HHB record ' + before.record_id);
    archived.add(before.record_id);
  }
  if (archived.size !== 2) throw new Error('HHB 54 record count mismatch');
  return archived;
}
const retired = archivedSubspeciesRows();
const states = [];
for (const [tableName, actions] of Object.entries(actionGroups)) {
  for (const action of actions) {
    states.push({
      tableName,
      ...(tableName === 'hostplants' && retired.has(action.after?.record_id)
        ? { action, state: 'applied_downstream' }
        : classifyAction(action, tables[tableName], downstreamAfterByRecord)),
    });
  }
}
const conflicts = states.filter((row) => row.state === 'conflict');
if (conflicts.length) {
  throw new Error(conflicts.map((row) => `${row.action.action_id}: ${row.reason}`).join('\n'));
}
const pending = states.filter((row) => row.state === 'pending');
const applied = states.filter((row) => ['applied', 'applied_downstream'].includes(row.state));
if (pending.length && applied.length) {
  throw new Error(`Partial audit state is not allowed: pending=${pending.length}, applied=${applied.length}`);
}

if (!pending.length) {
  const hasDownstreamRows = states.some(({ state }) => state === 'applied_downstream');
  console.log(JSON.stringify({
    state: hasDownstreamRows ? 'applied_downstream' : 'applied',
    changed: 0,
    ...(hasDownstreamRows ? {
      downstream_audits: [CANONICAL_MERGE_PATH, HOST_NAME_AUDIT_PATH, EXACT_HHB_SUCCESSOR_PATH, TWENTIETH_SUCCESSOR_PATH, TWENTY_FIRST_SUCCESSOR_PATH,
        ...(retired.size ? [path.join(ROOT, 'data/source_audits/adult-ecology-2026-12-26.json')] : []),
        path.join(ROOT, 'data/source_audits/twenty-eighth-role-corrections-2026-12-27.json'),
        path.join(ROOT, plantNameAuditPath)]
        .map((file) => path.relative(ROOT, file).split(path.sep).join('/')),
      downstream_rows: states.filter(({ state }) => state === 'applied_downstream').length,
    } : {}),
  }, null, 2));
  process.exit(0);
}

const outputs = {};
for (const tableName of Object.keys(tables)) {
  const pendingForTable = pending.filter((row) => row.tableName === tableName);
  outputs[tableName] = transformTable(
    tables[tableName],
    pendingForTable,
  );
  validateOutput(tableName, outputs[tableName], tables[tableName], pendingForTable);
}

if (CHECK_ONLY) {
  console.log(JSON.stringify({
    state: 'pending',
    would_change: true,
    changed: 0,
    action_counts: Object.fromEntries(Object.keys(tables).map((tableName) => [
      tableName,
      pending.filter((row) => row.tableName === tableName).length,
    ])),
  }, null, 2));
  process.exit(0);
}

atomicWrite(outputs);
console.log(JSON.stringify({
  state: 'applied',
  changed: pending.length,
  action_counts: Object.fromEntries(Object.keys(tables).map((tableName) => [
    tableName,
    pending.filter((row) => row.tableName === tableName).length,
  ])),
}, null, 2));
