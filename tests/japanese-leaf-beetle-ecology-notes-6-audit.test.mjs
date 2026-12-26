import { beforeAdultEcologyRaw } from './helpers/adult-ecology-history.mjs';
import {sourceRoles,projectSourceRolesPriorRaw} from './helpers/twenty-first-source-role-successor.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

import Papa from 'papaparse';

import { parseCsv, serializeField, toObjects } from '../scripts/lib/csvQuality.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const AUDIT_PATH = path.join(
  ROOT,
  'data/source_audits/japanese-leaf-beetle-ecology-notes-6-integrity-actions-2026-07-12.json',
);
const ACCOUNTS_PATH = path.join(
  ROOT,
  'data/source_audits/japanese-leaf-beetle-ecology-notes-6-all-accounts-2026-07-12.csv',
);
const APPLY_PATH = path.join(ROOT, 'scripts/apply-japanese-leaf-beetle-ecology-notes-6-audit.mjs');
const CANONICAL_MERGE_PATH = path.join(
  ROOT,
  'data/source_audits/leaf-beetle-canonical-taxonomy-merge-2026-07-12.json',
);
const AUDIT_SHA256 = 'fd2175310233b1a37c560b282321a868c08ea976065a345fa2d139c17c2ce991';
const SOURCE = '日本産ハムシ科生態覚書 (6)';
const audit = JSON.parse(fs.readFileSync(AUDIT_PATH, 'utf8'));
const canonicalMergeAudit = JSON.parse(fs.readFileSync(CANONICAL_MERGE_PATH, 'utf8'));
const TABLES = {
  hosts: { fileName: 'hostplants.csv', idColumn: 'record_id', actions: audit.host_actions },
  notes: { fileName: 'general_notes.csv', idColumn: 'record_id', actions: audit.note_actions },
};

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');
const referenceParts = (value) => String(value || '').split(/\s*;\s*/u).filter(Boolean);
const hasReference = (value, reference) => referenceParts(value).includes(reference);
const readRows = (filePath) => {
  const parsed = parseCsv(fs.readFileSync(filePath, 'utf8'));
  return { parsed, rows: toObjects(parsed) };
};
const writeRows = (filePath, columns, rows, bom = true) => fs.writeFileSync(
  filePath,
  `${bom ? '\ufeff' : ''}${columns.join(',')}\r\n${rows.map((row) => (
    columns.map((column) => serializeField(row[column] ?? '')).join(',')
  )).join('\r\n')}\r\n`,
  'utf8',
);

function makePendingFixture() {
  const dataRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'hamushi6-audit-'));
  const normalizedDir = path.join(dataRoot, 'normalized_data');
  fs.mkdirSync(normalizedDir);
  for (const fileName of ['insects.csv', ...Object.values(TABLES).map((table) => table.fileName)]) {
    const input = fs.readFileSync(path.join(ROOT, 'normalized_data', fileName));
    fs.writeFileSync(path.join(normalizedDir, fileName), fileName === 'insects.csv'
      ? beforeAdultEcologyRaw(input, 'insects') : input);
  }
  for (const {fileName} of Object.values(TABLES)) {
    const file=path.join(normalizedDir,fileName);
    fs.writeFileSync(file, projectSourceRolesPriorRaw(fs.readFileSync(file),fileName.replace('.csv',''),{strict:true}));
  }
  const reverseTableActions = (filePath, idColumn, actions) => {
    const { parsed, rows: originalRows } = readRows(filePath);
    let rows = originalRows.map((row) => ({ ...row }));
    let byId = new Map(rows.map((row) => [row[idColumn], row]));
    for (const action of actions) {
      const id = action.before?.[idColumn] ?? action.after?.[idColumn];
      if (!action.before) {
        rows = rows.filter((row) => row[idColumn] !== id);
        byId = new Map(rows.map((row) => [row[idColumn], row]));
        continue;
      }
      let row = byId.get(id);
      if (!row) {
        row = { ...action.before };
        rows.push(row);
        byId.set(id, row);
      } else {
        Object.assign(row, action.before);
      }
    }
    writeRows(filePath, parsed.header, rows, Boolean(parsed.bom));
  };

  const hostDecisions = JSON.parse(fs.readFileSync(
    path.join(ROOT, 'reports/host-name-audit-2026-12-04/decisions.json'), 'utf8',
  )).filter(({ file, source }) => file === 'hostplants.csv' && source.includes(SOURCE));
  reverseTableActions(path.join(normalizedDir, 'hostplants.csv'), 'record_id', hostDecisions.map((decision) => ({
    before: decision.before && { record_id: decision.id, ...decision.before },
    after: decision.after && { record_id: decision.id, ...decision.after },
  })));

  // The final repository intentionally applies the canonical-taxonomy merge
  // after source6. Rewind that downstream audit first so this fixture tests
  // source6 at its documented point in the ordered migration chain.
  reverseTableActions(
    path.join(normalizedDir, 'insects.csv'),
    'insect_id',
    canonicalMergeAudit.insect_actions,
  );
  reverseTableActions(
    path.join(normalizedDir, 'hostplants.csv'),
    'record_id',
    canonicalMergeAudit.host_actions,
  );
  reverseTableActions(
    path.join(normalizedDir, 'general_notes.csv'),
    'record_id',
    canonicalMergeAudit.note_actions,
  );

  for (const { fileName, idColumn, actions } of Object.values(TABLES)) {
    const filePath = path.join(normalizedDir, fileName);
    reverseTableActions(filePath, idColumn, actions);
  }
  return dataRoot;
}

function runApply(dataRoot, ...arguments_) {
  return spawnSync(process.execPath, [APPLY_PATH, ...arguments_], {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, HAMUSHI6_DATA_ROOT: dataRoot },
  });
}

function dataHashes(dataRoot) {
  return Object.fromEntries(Object.entries(TABLES).map(([tableName, { fileName }]) => [
    tableName,
    sha256(fs.readFileSync(path.join(dataRoot, 'normalized_data', fileName))),
  ]));
}

test('the original-PDF ledger covers every source6 account and seals only objective facts', () => {
  assert.equal(sha256(fs.readFileSync(AUDIT_PATH)), AUDIT_SHA256);
  assert.equal(audit.source.pdf_sha256, 'b16c29ef9ad7f9e017a0d1349c7907c013b7a6e5f53d8beae2d175230262f544');
  assert.equal(audit.counts.source_accounts, 112);
  assert.equal(audit.counts.mapped_source_accounts, 112);
  assert.equal(audit.counts.held_source_accounts, 0);
  assert.equal(audit.counts.approved_host_memberships_after, 206);
  assert.equal(audit.counts.approved_emergence_note_memberships_after, 103);
  assert.equal(audit.counts.approved_ecology_note_memberships_after, 95);
  assert.equal(audit.counts.approved_note_memberships_after, 198);
  assert.equal(audit.host_actions.length, 123);
  assert.equal(audit.note_actions.length, 202);
  assert.ok([...audit.host_actions, ...audit.note_actions]
    .every((action) => action.verification_status === 'original_pdf_page_verified'));
  const accounts = Papa.parse(
    fs.readFileSync(ACCOUNTS_PATH, 'utf8').replace(/^\uFEFF/u, ''),
    { header: true, skipEmptyLines: true },
  ).data;
  assert.equal(accounts.length, 112);
  assert.ok(accounts.every((account) => account.verification_status === 'original_pdf_page_verified'));
  assert.ok(accounts.every((account) => account.current_insect_ids));
  const rawThistle = accounts.find((account) => account.source_account_id === 'H6-003');
  assert.equal(rawThistle.accepted_host_memberships, 'species-H005:アザミ類');
  const clematisAccounts = accounts.filter((account) => account.source_food_text.includes('ボタンズル'));
  assert.equal(clematisAccounts.length, 3);
  assert.ok(clematisAccounts.every((account) => account.accepted_host_memberships.includes(':ボタンヅル')));
  const privet = accounts.find((account) => account.source_account_id === 'H6-091');
  assert.equal(privet.accepted_host_memberships, 'species-H119:イボタ類');
  const approvedNotes = audit.note_actions.map((action) => action.after).filter(Boolean);
  assert.equal(
    approvedNotes.some((row) => /と思われ|可能性|情報はない|不明である/u.test(row.content)),
    false,
  );
});

test('the final checkout remains valid after the documented downstream canonical merge', () => {
  const result = runApply(ROOT, '--check');
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const summary = JSON.parse(result.stdout);
  assert.equal(summary.state, 'applied_downstream');
  assert.equal(summary.would_change, false);
  assert.match(summary.downstream_audit, /leaf-beetle-canonical-taxonomy-merge/u);
});

test('325 exact actions apply across host and note tables and become byte-idempotent', () => {
  const dataRoot = makePendingFixture();
  try {
    const first = runApply(dataRoot);
    assert.equal(first.status, 0, first.stderr || first.stdout);
    const summary = JSON.parse(first.stdout);
    assert.equal(summary.changed, 325);
    assert.deepEqual(summary.action_counts, { hosts: 123, notes: 202 });

    const hostRows = readRows(path.join(dataRoot, 'normalized_data/hostplants.csv')).rows;
    const noteRows = readRows(path.join(dataRoot, 'normalized_data/general_notes.csv')).rows;
    const sourceHosts = hostRows.filter((row) => hasReference(row.reference, SOURCE));
    const sourceNotes = noteRows.filter((row) => hasReference(row.reference, SOURCE));
    assert.equal(sourceHosts.length, 206);
    assert.equal(sourceNotes.length, 198);
    assert.equal(sourceNotes.filter((row) => row.note_type === '出現時期').length, 103);
    assert.equal(sourceNotes.filter((row) => row.note_type === '生態情報').length, 95);
    assert.ok(sourceHosts.some((row) => (
      row.insect_id === 'species-H002' && row.plant_name === 'タデ' && row.observation_type === '国外'
    )));
    assert.ok(sourceHosts.some((row) => row.insect_id === 'species-H015' && row.plant_name === 'ワレモコウ'));
    assert.ok(sourceHosts.some((row) => row.insect_id === 'species-H084' && row.plant_name === 'ツワブキ'));
    assert.equal(sourceHosts.some((row) => ['species-H676', 'species-H092', 'species-H646'].includes(row.insect_id)), false);
    assert.equal(sourceHosts.some((row) => row.insect_id === 'species-H094' && row.plant_name === 'スギナ'), false);
    const h084Ecology = sourceNotes.find((row) => row.insect_id === 'species-H084' && row.note_type === '生態情報');
    assert.match(h084Ecology.content, /葉面に産卵/);
    assert.equal(h084Ecology.page, '44');
    assert.equal(h084Ecology.year, '2012');
    assert.ok(sourceNotes.some((row) => (
      row.insect_id === 'species-H019' && row.note_type === '出現時期' && row.content === '7月に採集記録'
    )));

    const afterFirst = dataHashes(dataRoot);
    const check = runApply(dataRoot, '--check');
    assert.equal(check.status, 0, check.stderr || check.stdout);
    assert.equal(JSON.parse(check.stdout).state, 'applied');
    const second = runApply(dataRoot);
    assert.equal(second.status, 0, second.stderr || second.stdout);
    assert.equal(JSON.parse(second.stdout).changed, 0);
    assert.deepEqual(dataHashes(dataRoot), afterFirst);
    assert.doesNotMatch(fs.readFileSync(APPLY_PATH, 'utf8'), /public\//u);
  } finally {
    fs.rmSync(dataRoot, { recursive: true, force: true });
  }
});

test('check mode validates the prospective result without writing pending data', () => {
  const dataRoot = makePendingFixture();
  try {
    const before = dataHashes(dataRoot);
    const result = runApply(dataRoot, '--check');
    assert.equal(result.status, 0, result.stderr || result.stdout);
    const summary = JSON.parse(result.stdout);
    assert.equal(summary.state, 'pending');
    assert.equal(summary.would_change, true);
    assert.equal(summary.changed, 0);
    assert.deepEqual(dataHashes(dataRoot), before);
  } finally {
    fs.rmSync(dataRoot, { recursive: true, force: true });
  }
});

test('partial application is rejected before either table is written', () => {
  const dataRoot = makePendingFixture();
  try {
    const action = audit.host_actions[0];
    const filePath = path.join(dataRoot, 'normalized_data/hostplants.csv');
    const { parsed, rows } = readRows(filePath);
    Object.assign(rows.find((row) => row.record_id === action.after.record_id), action.after);
    writeRows(filePath, parsed.header, rows, Boolean(parsed.bom));
    const before = dataHashes(dataRoot);
    const result = runApply(dataRoot);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Partial audit state is not allowed/u);
    assert.deepEqual(dataHashes(dataRoot), before);
  } finally {
    fs.rmSync(dataRoot, { recursive: true, force: true });
  }
});

test('unexpected before-state drift is rejected without cross-table writes', () => {
  const dataRoot = makePendingFixture();
  try {
    const action = audit.note_actions.find((item) => item.before && item.after);
    const filePath = path.join(dataRoot, 'normalized_data/general_notes.csv');
    const { parsed, rows } = readRows(filePath);
    rows.find((row) => row.record_id === action.before.record_id).content += '予期しない変更';
    writeRows(filePath, parsed.header, rows, Boolean(parsed.bom));
    const before = dataHashes(dataRoot);
    const result = runApply(dataRoot);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /drifted/u);
    assert.deepEqual(dataHashes(dataRoot), before);
  } finally {
    fs.rmSync(dataRoot, { recursive: true, force: true });
  }
});

test('canonical host merges cannot mask a mixed successor or a one-cell source6 drift', () => {
  const dataRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'source6-verify-'));
  try {
    const dir = path.join(dataRoot, 'normalized_data');
    fs.mkdirSync(dir);
    for (const file of ['insects.csv', 'hostplants.csv', 'general_notes.csv']) {
      fs.copyFileSync(path.join(ROOT, 'normalized_data', file), path.join(dir, file));
    }
    const file = path.join(dir, 'general_notes.csv');
    const { parsed, rows } = readRows(file);
    const row = rows.find(x => x.record_id === 'note-hamushi6-audit-20260712-0053');
    assert.equal(row.page, '39');
    const July = new Map(audit.note_actions.filter(x => x.after).map(x => [x.after.record_id, x.after]));
    assert.equal(July.get(row.record_id).page, '38');
    for (const value of ['38', '999']) {
      row.page = value;
      writeRows(file, parsed.header, rows, Boolean(parsed.bom));
      const before = dataHashes(dataRoot);
      const run = runApply(dataRoot);
      assert.notEqual(run.status, 0);
      assert.match(run.stderr, /Source6 notes drifted/);
      assert.deepEqual(dataHashes(dataRoot), before);
    }
    // This is an explicitly historical whole-July transaction, not a mixed
    // latest-host/rolled-back-note fixture. First rewind the exact new stage.
    const insectFile = path.join(dir, 'insects.csv');
    fs.writeFileSync(insectFile, beforeAdultEcologyRaw(fs.readFileSync(insectFile), 'insects'));
    for(const tableName of ['hostplants','general_notes']){
      const historical=projectSourceRolesPriorRaw(fs.readFileSync(path.join(ROOT,'normalized_data',tableName+'.csv')),tableName,{strict:true});
      fs.writeFileSync(path.join(dir,tableName+'.csv'),historical);
    }
    const prior=readRows(file);
    writeRows(file, prior.parsed.header, prior.rows.map(r=>July.get(r.record_id)??r), Boolean(prior.parsed.bom));
    const before = dataHashes(dataRoot);
    const run = runApply(dataRoot);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(JSON.parse(run.stdout).changed, 0);
    assert.deepEqual(dataHashes(dataRoot), before);
  } finally {
    fs.rmSync(dataRoot, { recursive: true, force: true });
  }
});

test('the later exact source6 plant stage and note cannot be rolled back or tampered in the canonical checkout', () => {
  const dataRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'source6-guard30-'));
  try {
    const dir=path.join(dataRoot,'normalized_data');fs.mkdirSync(dir);
    for(const file of ['insects.csv','hostplants.csv','general_notes.csv'])fs.copyFileSync(path.join(ROOT,'normalized_data',file),path.join(dir,file));
    const file=path.join(dir,'hostplants.csv'),{parsed,rows}=readRows(file);
    const index=rows.findIndex(r=>r.record_id==='hostplant-900386'),after=rows[index];
    assert.equal(after.observation_type,'飼育');
    assert.match(after.notes,/孵化幼虫/);
    for(const changed of [{...after,observation_type:'野外（国内）',notes:''},{...after,notes:after.notes+'tamper'},{...after,plant_part:'葉'}]){
      rows[index]=changed;writeRows(file,parsed.header,rows,Boolean(parsed.bom));
      const before=dataHashes(dataRoot),run=runApply(dataRoot);
      assert.notEqual(run.status,0);
      assert.match(run.stderr,/hostplant-900386/);
      assert.deepEqual(dataHashes(dataRoot),before);
    }
    rows[index]=after;writeRows(file,parsed.header,rows,Boolean(parsed.bom));
    const before=dataHashes(dataRoot),run=runApply(dataRoot);
    assert.equal(run.status,0,run.stderr);assert.deepEqual(dataHashes(dataRoot),before);
  }finally{fs.rmSync(dataRoot,{recursive:true,force:true});}
});


test('latest complete source6 refinement rejects an isolated host or note rollback without writes',()=>{
 const dataRoot=fs.mkdtempSync(path.join(os.tmpdir(),'source6-twenty-first-'));
 try{
  const dir=path.join(dataRoot,'normalized_data');fs.mkdirSync(dir);
  for(const file of ['insects.csv','hostplants.csv','general_notes.csv'])fs.copyFileSync(path.join(ROOT,'normalized_data',file),path.join(dir,file));
  for(const table of ['hostplants','general_notes']){
   const file=path.join(dir,table+'.csv'),original=fs.readFileSync(file);
   const {parsed,rows}=readRows(file);
   const candidate=sourceRoles.tables[table].rows.find(r=>r.source.startsWith('Memo6'));
   assert(candidate);
   const index=rows.findIndex(r=>r.record_id===candidate.id);
   assert(index>=0);
   rows[index]={...candidate.before};
   writeRows(file,parsed.header,rows,Boolean(parsed.bom));
   const before=dataHashes(dataRoot),run=runApply(dataRoot);
   assert.notEqual(run.status,0);
   assert.match(run.stderr,/Source6 notes drifted or mix exact later records/);
   assert.deepEqual(dataHashes(dataRoot),before);
   fs.writeFileSync(file,original);
  }
  const final=runApply(dataRoot,'--check');assert.equal(final.status,0,final.stderr);
 }finally{fs.rmSync(dataRoot,{recursive:true,force:true});}
});
