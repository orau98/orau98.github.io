import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { writeAuditTables } from '../scripts/lib/writeAuditTables.mjs';

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'audit-write-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const tables = {};
  const outputs = {};
  for (const name of ['hosts', 'notes']) {
    const filePath = path.join(root, name + '.csv');
    const source = '\uFEFFid,content\r\n1,"複数\r\n行"\r\n';
    fs.writeFileSync(filePath, source);
    tables[name] = { filePath, source };
    outputs[name] = source.replace('複数', name);
  }
  const read = name => fs.readFileSync(tables[name].filePath, 'utf8');
  return { root, tables, outputs, read };
}

test('a failed second replacement restores the original bytes and allows a retry', t => {
  const { root, tables, outputs, read } = fixture(t);
  const rename = fs.renameSync;
  const failure = t.mock.method(fs, 'renameSync', (from, to) => {
    if (path.basename(from) === 'next' && to === tables.notes.filePath) throw new Error('second rename');
    return rename(from, to);
  });
  assert.throws(() => writeAuditTables(tables, outputs), /second rename/);
  for (const name of Object.keys(tables)) assert.equal(read(name), tables[name].source);
  assert.deepEqual(fs.readdirSync(root).sort(), ['hosts.csv', 'notes.csv']);
  failure.mock.restore();
  writeAuditTables(tables, outputs);
  for (const name of Object.keys(tables)) assert.equal(read(name), outputs[name]);
});

test('backup cleanup after commit never removes installed files or holds the lock', t => {
  const { tables, outputs, read } = fixture(t);
  const rm = fs.rmSync;
  const cleanup = t.mock.method(fs, 'rmSync', (dir, options) => {
    if (dir.startsWith(tables.notes.filePath + '.audit-')) throw new Error('backup cleanup');
    return rm(dir, options);
  });
  const warning = t.mock.method(console, 'warn', () => {});
  writeAuditTables(tables, outputs);
  cleanup.mock.restore();
  assert.match(warning.mock.calls[0].arguments[0], /backup cleanup/);
  for (const name of Object.keys(tables)) {
    assert.equal(read(name), outputs[name]);
    assert.equal(fs.existsSync(tables[name].filePath + '.audit-lock'), false);
  }
});

test('a concurrent writer or a changed input prevents replacement of every table', t => {
  const { tables, outputs, read } = fixture(t);
  const lock = tables.notes.filePath + '.audit-lock';
  fs.writeFileSync(lock, '');
  assert.throws(() => writeAuditTables(tables, outputs), { code: 'EEXIST' });
  assert.equal(fs.existsSync(lock), true);
  fs.unlinkSync(lock);
  fs.writeFileSync(tables.notes.filePath, 'concurrent edit');
  assert.throws(() => writeAuditTables(tables, outputs), /changed after validation/);
  assert.equal(read('hosts'), tables.hosts.source);
  assert.equal(read('notes'), 'concurrent edit');
});
