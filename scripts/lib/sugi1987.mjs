import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { parseCsv, toObjects, serializeField } from './csvQuality.mjs';

const title = '日本産蛾類生態図鑑';
const source = new URL('../../data/source_audits/sugi-1987.json', import.meta.url);
const read = path => fs.readFileSync(new URL('../../normalized_data/' + path, import.meta.url), 'utf8');
const rows = path => toObjects(parseCsv(read(path)));
const raw = fs.readFileSync(source);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const approvedDigest = 'bfb696e0fd2b253e81b253060d83f5100a880921fe691e0e4f8f53a4616a5ec3';
assert.equal(sha(raw), approvedDigest, '杉編（1987）監査台帳の変更を確認してください');
const ledger = JSON.parse(raw);
export const isSugiRow = row => /^(?:note|host)-sugi1987-/.test(row.record_id)
  || /日本産蛾類生態図鑑|sugi-1987-moths/.test(row.reference);

export function projectSugi(records = ledger.records) {
  const hosts = new Map();
  const notes = new Map();
  const keys = new Set();
  const pairs = new Set();
  for (const row of records) {
    const { source_id: key, printed_page: p, insect_id: id, decision, approved_content: content } = row;
    assert.ok(key && !keys.has(key) && row.original_name && row.original_scientific_name, key);
    keys.add(key);
    assert.ok(Number.isInteger(p) && p >= 13 && p <= 244 && row.pdf_page === 2 + Math.floor(p / 2), key);
    assert.ok(['include', 'needs_review', 'already_covered', 'exclude'].includes(decision), key);
    if (decision !== 'include') {
      assert.ok(row.reason && !content && !row.hosts.length, key);
      continue;
    }
    assert.ok(id && row.current_name && row.current_scientific_name && (content.trim() || row.hosts.length), key);
    const reference = title + ' p. ' + p;
    if (content) {
      const rid = 'note-sugi1987-' + key;
      notes.set(rid, { record_id: rid, insect_id: id, note_type: '生態情報', content, reference, page: String(p), year: '1987' });
    }
    for (const [index, plant] of row.hosts.entries()) {
      const pair = id + '/' + plant.name;
      assert.ok(plant.name && plant.family && !pairs.has(pair), pair);
      pairs.add(pair);
      const rid = 'host-sugi1987-' + key + '-' + (index + 1);
      hosts.set(rid, {
        record_id: rid, insect_id: id, plant_name: plant.name, plant_family: plant.family,
        observation_type: '文献', plant_part: plant.part || '', life_stage: '幼虫', reference, notes: plant.notes || '',
      });
    }
  }
  return { hosts, notes };
}

// 過去の監査は追加前の母集団で再現する。未承認行や改変行は除外せず、ここで検出する。
export function notesBeforeSugi(current) {
  const expected = projectSugi().notes;
  const previous = new Map(current);
  for (const [key, note] of expected) {
    assert.deepEqual(current.get(key), note, key);
    previous.delete(key);
  }
  for (const row of previous.values()) assert.ok(!isSugiRow(row), row.record_id);
  return previous;
}

// 既存の別文献・改行・引用符を保存し、監査済みの不足行だけを補う。
export function checkSugi(write = false) {
  const { hosts, notes } = projectSugi();
  const insects = new Map(rows('insects.csv').map(r => [r.insect_id, r]));
  const { plants } = JSON.parse(read('ylist-lite.json'));
  for (const row of ledger.records) {
    if (row.decision !== 'include') continue;
    const insect = insects.get(row.insect_id);
    assert.equal(insect?.japanese_name, row.current_name, row.source_id);
    assert.equal(insect.scientific_name, row.current_scientific_name, row.source_id);
    for (const h of row.hosts) assert.equal(plants[h.name]?.familyJp, h.family, h.name);
  }
  const changes = [];
  for (const [file, expected] of [['hostplants.csv', hosts], ['general_notes.csv', notes]]) {
    const text = read(file);
    const parsed = parseCsv(text);
    const pending = new Map(expected);
    for (const row of toObjects(parsed)) {
      if (!isSugiRow(row)) continue;
      const { __recordIndex: _index, ...record } = row;
      assert.deepEqual(record, pending.get(record.record_id), record.record_id);
      pending.delete(record.record_id);
    }
    if (!pending.size) continue;
    assert.ok(write, file + ' 未反映 ' + pending.size + '件');
    assert.ok(text.endsWith('\r\n'), file);
    const addition = [...pending.values()].map(row =>
      parsed.header.map(field => serializeField(row[field])).join(',') + '\r\n').join('');
    changes.push([file, text + addition]);
  }
  for (const [file, text] of changes) fs.writeFileSync(new URL('../../normalized_data/' + file, import.meta.url), text);
  return { notes: notes.size, hosts: hosts.size };
}
