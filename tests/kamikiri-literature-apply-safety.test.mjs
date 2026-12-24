import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const normalizedPaths = [
  'normalized_data/hostplants.csv',
  'normalized_data/general_notes.csv',
  'normalized_data/insects.csv',
];

const hashes = (root = process.cwd()) => Object.fromEntries(normalizedPaths.map((filePath) => [
  filePath,
  crypto.createHash('sha256').update(fs.readFileSync(path.join(root, filePath))).digest('hex'),
]));

const createTemporaryDataRoot = () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kamikiri-apply-data-'));
  fs.mkdirSync(path.join(root, 'normalized_data'));
  for (const filePath of normalizedPaths) {
    fs.copyFileSync(filePath, path.join(root, filePath));
  }
  return root;
};

test('監査適用は必須列欠落時に既存CSVを一切変更しない', () => {
  const temporaryAudit = path.join(os.tmpdir(), `kamikiri-invalid-audit-${process.pid}.csv`);
  const dataRoot = createTemporaryDataRoot();
  fs.writeFileSync(
    temporaryAudit,
    'audit_id,insect_id,decision\ninvalid,species-22628,include\n',
    'utf8',
  );
  const before = hashes(dataRoot);
  try {
    const result = spawnSync(process.execPath, ['scripts/apply-kamikiri-literature-audit.mjs'], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        KAMIKIRI_LITERATURE_AUDIT_PATH: temporaryAudit,
        KAMIKIRI_LITERATURE_DATA_ROOT: dataRoot,
      },
      encoding: 'utf8',
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /is missing current_japanese_name/);
    assert.deepEqual(hashes(dataRoot), before);
  } finally {
    fs.rmSync(temporaryAudit, { force: true });
    fs.rmSync(dataRoot, { recursive: true, force: true });
  }
});

test('統合済み旧IDに新しい文献行が付いたら削除せず停止する', () => {
  const dataRoot = createTemporaryDataRoot();
  const hostplantsPath = path.join(dataRoot, 'normalized_data/hostplants.csv');
  fs.appendFileSync(
    hostplantsPath,
    'host-merged-duplicate-safety,species-22610,クリ,ブナ科,文献,,幼虫,別文献,\r\n',
    'utf8',
  );
  const before = hashes(dataRoot);
  try {
    const result = spawnSync(process.execPath, ['scripts/apply-kamikiri-literature-audit.mjs'], {
      cwd: process.cwd(),
      env: { ...process.env, KAMIKIRI_LITERATURE_DATA_ROOT: dataRoot },
      encoding: 'utf8',
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Merged duplicate IDs gained linked evidence/);
    assert.deepEqual(hashes(dataRoot), before);
  } finally {
    fs.rmSync(dataRoot, { recursive: true, force: true });
  }
});

test('共有台帳のrecord_idが壊れていたら正規化CSVを一切変更しない', () => {
  const temporaryAudit = path.join(
    os.tmpdir(),
    `kamikiri-invalid-shared-audit-${process.pid}.csv`,
  );
  const dataRoot = createTemporaryDataRoot();
  const source = fs.readFileSync(
    'data/source_audits/japanese-longhorn-beetles-2007-shared-host-index.csv',
    'utf8',
  );
  fs.writeFileSync(
    temporaryAudit,
    source.replace(/host-kamikiri-shared-[0-9a-f]{12}/, 'host-kamikiri-shared-invalid'),
    'utf8',
  );
  const before = hashes(dataRoot);
  try {
    const result = spawnSync(process.execPath, ['scripts/apply-kamikiri-literature-audit.mjs'], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        KAMIKIRI_SHARED_HOST_INDEX_AUDIT_PATH: temporaryAudit,
        KAMIKIRI_LITERATURE_DATA_ROOT: dataRoot,
      },
      encoding: 'utf8',
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /invalid proposed record_id/);
    assert.deepEqual(hashes(dataRoot), before);
  } finally {
    fs.rmSync(temporaryAudit, { force: true });
    fs.rmSync(dataRoot, { recursive: true, force: true });
  }
});

test('再監査前の寄主見出しを修正し、既存のキヅタ類との重複を残さない', () => {
  const dataRoot = createTemporaryDataRoot();
  const hostsPath = path.join(dataRoot, 'normalized_data/hostplants.csv');
  try {
    const before = hashes(dataRoot);
    const current = fs.readFileSync(hostsPath, 'utf8');
    const oldNames = new Map([
      ['ピラカンサ類', 'ピラカンサ新'], ['ビワ', 'ビク'],
      ['ブドウ類', 'ブドウ'], ['キヅタ類', 'キツタ類'],
    ]);
    const reviewedRecords = /^(?:hostplant-kamikiri-audit-20260625-(?:008[0-4]|0169|066[4-9]|0670)|host-kamikiri-shared-(?:3e713221fa8c|28706fd7167e|2c16a890ae00|7b33f70844bf|49949ea89c7f)|hostplant-912847),[^\r\n]+/gm;
    let restored = 0;
    const old = current.replace(reviewedRecords, (row) => {
      const fields = row.split(',');
      assert.equal(fields.length, 9);
      assert.ok(oldNames.has(fields[2]));
      fields[2] = fields[0] === 'hostplant-912847' ? 'ピラカンサ' : oldNames.get(fields[2]);
      fields[8] = '';
      restored += 1;
      return fields.join(',');
    });
    assert.equal(restored, 19);
    const oldIvy = [
      'hostplant-908857,species-22594,キヅタ類,ウコギ科,文献,,幼虫,日本産カミキリムシ,',
      'hostplant-911965,species-22596,キヅタ類,ウコギ科,文献,,幼虫,日本産カミキリムシ,基亜種(サタサビカミキリ)のデータに基づく',
      'hostplant-911967,species-22598,キヅタ類,ウコギ科,文献,,幼虫,日本産カミキリムシ,基亜種(サタサビカミキリ)のデータに基づく',
    ];
    fs.writeFileSync(hostsPath, old + oldIvy.join('\r\n') + '\r\n');
    const result = spawnSync(process.execPath, ['scripts/apply-kamikiri-literature-audit.mjs'], {
      cwd: process.cwd(),
      env: { ...process.env, KAMIKIRI_LITERATURE_DATA_ROOT: dataRoot },
      encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(hashes(dataRoot), before);
  } finally {
    fs.rmSync(dataRoot, { recursive: true, force: true });
  }
});

test('ピラカンサの旧記録に別の備考があれば上書きしない', () => {
  const dataRoot = createTemporaryDataRoot();
  const hostsPath = path.join(dataRoot, 'normalized_data/hostplants.csv');
  try {
    const current = fs.readFileSync(hostsPath, 'utf8');
    const updated = current.replace(/^(hostplant-912847,species-1150),ピラカンサ類,([^\r\n]+),原文の寄主名は[^\r\n]+/m,
      '$1,ピラカンサ,$2,別の観察で確認された情報');
    assert.notEqual(updated, current);
    fs.writeFileSync(hostsPath, updated);
    const before = hashes(dataRoot);
    const result = spawnSync(process.execPath, ['scripts/apply-kamikiri-literature-audit.mjs'], {
      cwd: process.cwd(),
      env: { ...process.env, KAMIKIRI_LITERATURE_DATA_ROOT: dataRoot },
      encoding: 'utf8',
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /hostplant-912847: reviewed host note gained additional evidence/);
    assert.deepEqual(hashes(dataRoot), before);
  } finally {
    fs.rmSync(dataRoot, { recursive: true, force: true });
  }
});

test('監査適用は再実行しても同じCSVを生成する', () => {
  const dataRoot = createTemporaryDataRoot();
  try {
    const before = hashes(dataRoot);
    for (let index = 0; index < 2; index += 1) {
      const result = spawnSync(process.execPath, ['scripts/apply-kamikiri-literature-audit.mjs'], {
        cwd: process.cwd(),
        env: { ...process.env, KAMIKIRI_LITERATURE_DATA_ROOT: dataRoot },
        encoding: 'utf8',
      });
      assert.equal(result.status, 0, result.stderr);
    }
    assert.deepEqual(hashes(dataRoot), before);
  } finally {
    fs.rmSync(dataRoot, { recursive: true, force: true });
  }
});
