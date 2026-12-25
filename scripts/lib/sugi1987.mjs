import { projectASc32SugiHistoricalTaxon } from './aSc32History.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { parseCsv, toObjects, serializeField } from './csvQuality.mjs';
import { projectWalkerButlerSc35HistoricalTaxon } from './aWalkerButlerSc35History.mjs';
import { priorNextInsect } from './nextOriginalInsectSuccessors.mjs';

const title = '日本産蛾類生態図鑑';
const source = new URL('../../data/source_audits/sugi-1987.json', import.meta.url);
const read = path => fs.readFileSync(new URL('../../normalized_data/' + path, import.meta.url), 'utf8');
const rows = path => toObjects(parseCsv(read(path)));
const raw = fs.readFileSync(source);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const approvedDigest = '0c604c60d1b164eb7dd48ace96b7760cd42a90a82855bbd2088f399fe92aad92';
assert.equal(sha(raw), approvedDigest, '杉編（1987）監査台帳の変更を確認してください');
const ledger = JSON.parse(raw);
const followupRaw = fs.readFileSync(new URL('../../data/source_audits/sugi-1987-followup.json', import.meta.url));
assert.equal(sha(followupRaw), '66dd03ec44156425e499be6f6dd4ddb77182fe78390e42c9eaea111ebb42f72b', '関連文献の寄主台帳の変更を確認してください');
const followup = JSON.parse(followupRaw);
// The two later original-image OCR corrections retain the historical ledger
// bytes, and require the complete original projected row before applying.
const successorRaw = fs.readFileSync(new URL('../../data/source_audits/sugi2-cossus1-original-2026-12-23.json', import.meta.url));
assert.equal(sha(successorRaw), '87eb867b59d76258fc5866daf5893da4c6fc79d67095b7bbecaaeef2d252e327');
const noteSuccessors = new Map(JSON.parse(successorRaw).noteChanges.map(row => [row.id, row]));
assert.deepEqual([...noteSuccessors.keys()], ['note-sugi1987-p050-03','note-sugi1987-p091-03']);
// Three later independently checked original-image notes. Prior sealed ledgers remain untouched.
const laterRaw = fs.readFileSync(new URL('../../data/source_audits/sugi3-original-2026-12-23.json', import.meta.url));
assert.equal(sha(laterRaw), 'e5a0b08809d74d76cdcbb9a6ec578c9d364ef2a82303ff4b69981deaddc39921');
const later = JSON.parse(laterRaw);
assert.deepEqual(later.map(r => r.id), ['note-sugi1987-p180-01','note-sugi1987-p194-03','note-sugi1987-p236-03']);
for (const row of later) {
  assert.ok(!noteSuccessors.has(row.id));
  noteSuccessors.set(row.id, row);
}

export function applySugiNoteSuccessor(note) {
  const edit = noteSuccessors.get(note.record_id);
  if (!edit) return note;
  assert.deepEqual(note, edit.before, edit.id + ' sealed predecessor');
  assert.deepEqual({...edit.before, content:edit.after.content}, edit.after, edit.id + ' content-only successor');
  return edit.after;
}
// Preserve the frozen follow-up ledger and replay only the exact later
// original-image observation category for Yokota et al. p16/Fig.3.
const condition4Raw=fs.readFileSync(new URL('../../data/source_audits/dec23-original-condition4-2026-12-23.json',import.meta.url));
assert.equal(sha(condition4Raw),'25c974850cf18a422f1c211026ad98786472d3030db63ebd80a57a1f4c837cae');
const yokotaCondition=JSON.parse(condition4Raw).changes.filter(r=>r.id==='host-refcheck-yokota-2024-kawasaki-notodontidae-1');
assert.equal(yokotaCondition.length,1);
export function applyFollowupHostSuccessor(record){
 const [edit]=yokotaCondition;
 if(record.record_id!==edit.id)return record;
 assert.deepEqual(record,edit.before,edit.id+' historical follow-up row');
 assert.deepEqual({...edit.before,observation_type:'野外（国内）'},edit.after,edit.id+' exact observation-only successor');
 return edit.after;
}
const relatedPrefix = 'host-refcheck-';
const citation = (page, continuation) => {
  if (!continuation) return title + ' p. ' + page;
  const next = page + 1;
  assert.deepEqual(continuation, { printed_page: next, pdf_page: 2 + Math.floor(next / 2) });
  return title + ' pp. ' + page + '-' + next;
};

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
    const reference = citation(p, row.continued_on);
    if (content) {
      const rid = 'note-sugi1987-' + key;
      notes.set(rid, applySugiNoteSuccessor({ record_id: rid, insect_id: id, note_type: '生態情報', content, reference, page: String(p), year: '1987' }));
    }
    for (const [index, plant] of row.hosts.entries()) {
      const pair = id + '/' + plant.name;
      assert.ok(plant.name && plant.family && !pairs.has(pair), pair);
      pairs.add(pair);
      const rid = 'host-sugi1987-' + key + '-' + (index + 1);
      hosts.set(rid, {
        record_id: rid, insect_id: id, plant_name: plant.name, plant_family: plant.family,
        observation_type: '文献', plant_part: plant.part || '', life_stage: '幼虫',
        reference: citation(p, plant.continued_on), notes: plant.notes || '',
      });
    }
  }
  return { hosts, notes };
}

// 保留を調べる過程で見つかった他文献は、原図鑑と別の出典・IDで取り込む。
export function projectFollowupHosts() {
  const hosts = new Map();
  const origins = new Map(ledger.records.map(row => [row.source_id, row]));
  for (const row of followup.records) {
    const { origin_id, insect_id, source_key, reference, locator, url } = row;
    assert.ok(origins.get(origin_id)?.related_sources?.includes(source_key), source_key);
    assert.ok(row.decision === 'include' && row.hosts.length && row.reason && reference && locator && url, source_key);
    for (const [index, h] of row.hosts.entries()) {
      const record_id = relatedPrefix + source_key + '-' + (index + 1);
      assert.ok(!hosts.has(record_id) && h.name && h.family, record_id);
      hosts.set(record_id, applyFollowupHostSuccessor({
        record_id, insect_id, plant_name: h.name, plant_family: h.family,
        observation_type: '文献', plant_part: h.part || '', life_stage: '幼虫', reference, notes: h.notes || '',
      }));
    }
  }
  return hosts;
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

// Preserve the sealed historical Sugi ledger; four later original-image
// organ clarifications are exact, whole-row successors to its host records.
const leaf4Raw = fs.readFileSync(new URL('../../data/source_audits/sugi1987-leaf4-original-2026-12-24.json', import.meta.url));
assert.equal(sha(leaf4Raw), 'fa62a05acd2acf1112800618892c8c27412ed2acb8a43bd338e4979c14c0e869', 'Sugi leaf4 exact ledger changed');
const leaf4 = JSON.parse(leaf4Raw).changes;
assert.deepEqual(leaf4.map(z=>z.before.record_id), [
  'host-sugi1987-p017-04-1', 'host-sugi1987-p037-03-1',
  'host-sugi1987-p136-03-1', 'host-sugi1987-p157-01-2'
]);
export function applySugiHostLeaf4Successors(hosts) {
  const out = new Map(hosts);
  for (const z of leaf4) {
    assert.deepEqual(out.get(z.before.record_id), z.before, z.before.record_id);
    assert.deepEqual(z.after, {...z.before, plant_part:'葉', notes:z.after.notes});
    out.set(z.after.record_id, z.after);
  }
  return out;
}

export function checkSugi(write = false) {
  const { hosts, notes } = projectSugi();
  const insects = new Map(rows('insects.csv').map(r => [r.insect_id, r]));
  const { plants } = JSON.parse(read('ylist-lite.json'));
  const profiles = new Map(rows('plant_profiles.csv').map(row => [row.profile_id, row]));
  const followupHosts = projectFollowupHosts();
  const approvedHosts = new Map([...applySugiHostLeaf4Successors(hosts), ...followupHosts]);
  const pairs = new Set();
  for (const row of [...ledger.records, ...followup.records]) {
    if (row.decision !== 'include') continue;
    const insect = projectASc32SugiHistoricalTaxon(projectWalkerButlerSc35HistoricalTaxon(priorNextInsect(insects.get(row.insect_id)),'sugi'));
    assert.equal(insect?.japanese_name, row.current_name, row.source_id);
    // Later primary taxonomic revision: only the exact audited successor may
    // stand in for the sealed 1987 ledger's historical name.
    const approvedSuccessorNames = {
      'species-6057': 'Agrocholorta nawae (Matsumura, 1926)',
      'species-5394': 'Catocala nivea Butler, 1877',
      'species-5395': 'Catocala ella Butler, 1877',
      'species-5396': 'Catocala mirifica Butler, 1877',
      'species-5397': 'Catocala koreana Staudinger, 1892',
      'species-5399': 'Catocala deuteronympha Staudinger, 1861',
      'species-5403': 'Catocala bella Butler, 1877',
      'species-5419': 'Catocala jonasii Butler, 1877',
    };
    if (Object.hasOwn(approvedSuccessorNames, row.insect_id)) {
      const successorRaw = fs.readFileSync(new URL('../../data/source_audits/continuing-original-insects-2026-12-23.json', import.meta.url));
      assert.equal(sha(successorRaw), '6b60847db397dbd7e899e542ba29a7d33872bfbc73559271aa73658950331c53', 'Later nomenclature ledger changed');
      const successors = JSON.parse(successorRaw).changes.filter(c => c.id === row.insect_id);
      assert.equal(successors.length, 1);
      const [entry] = successors;
      const { __recordIndex: _index, ...actual } = insect;
      assert.deepEqual(actual, entry.after, row.source_id);
      assert.equal(entry.before.scientific_name, row.current_scientific_name, row.source_id);
      assert.equal(entry.after.scientific_name, approvedSuccessorNames[row.insect_id], row.source_id);
    } else if (row.insect_id === 'species-4976') {
      // Exact original-genus successor for the sealed p216-02 Sugi record.
      const successorRaw = fs.readFileSync(new URL('../../data/source_audits/a-nolamoore9-sc-original-2026-12-25.json', import.meta.url));
      assert.equal(sha(successorRaw), 'f0a43499307fc4301efe0f1477c5572459acb3bede3c25e4e65e1e06243463f2');
      const entries = JSON.parse(successorRaw).changes.filter(c => c.id === row.insect_id);
      assert.equal(entries.length, 1);
      const [entry] = entries;
      const { __recordIndex: _index, ...actual } = insect;
      assert.equal(row.source_id, 'p216-02');
      assert.deepEqual(actual, entry.after, row.source_id);
      assert.deepEqual(Object.keys(entry.before).filter(k => entry.before[k] !== entry.after[k]), ['scientific_name']);
      assert.equal(entry.before.scientific_name, row.current_scientific_name, row.source_id);
      assert.equal(entry.before.scientific_name, 'Risoba prominens (Moore, 1881)', row.source_id);
      assert.equal(entry.after.scientific_name, 'Risoba prominens Moore, 1881', row.source_id);
    } else if (row.insect_id === 'species-3468') {
      // Preserve the sealed 1987 transcription and require the entire later
      // independently verified neuter-agreement successor, not a loose alias.
      const successorRaw = fs.readFileSync(new URL('../../data/source_audits/moth-scientific7-original-2026-12-24.json', import.meta.url));
      assert.equal(sha(successorRaw), '69d32537d489606ef4ba6246f6e04de10f68260f7adace767d535ecb02f08369');
      const entries = JSON.parse(successorRaw).changes.filter(c => c.id === row.insect_id);
      assert.equal(entries.length, 1);
      const [entry] = entries;
      const { __recordIndex: _index, ...actual } = insect;
      assert.deepEqual(actual, entry.after, row.source_id);
      assert.equal(entry.before.scientific_name, row.current_scientific_name, row.source_id);
      assert.equal(entry.after.scientific_name, 'Euparyphasma maximum (Leech, 1889)', row.source_id);
    } else {
      assert.equal(insect.scientific_name, row.current_scientific_name, row.source_id);
    }
    for (const h of row.hosts) {
      const pair = row.insect_id + '/' + h.name;
      assert.ok(!pairs.has(pair), pair);
      pairs.add(pair);
      if (plants[h.name]) {
        assert.equal(plants[h.name].familyJp, h.family, h.name);
      } else if (h.plant_profile) {
        const profile = profiles.get(h.plant_profile);
        assert.equal(profile?.plant_name, h.name, h.name);
        assert.equal(profile.family, h.family, h.name);
      } else {
        // 両辞書の収録外はハッシュで固定した原典・学名付きの行だけを認める。
        assert.ok(h.scientific_name && h.plant_source?.startsWith('https://'), h.name);
      }
    }
  }
  const changes = [];
  for (const [file, expected] of [['hostplants.csv', approvedHosts], ['general_notes.csv', notes]]) {
    const text = read(file);
    const parsed = parseCsv(text);
    const pending = new Map(expected);
    for (const row of toObjects(parsed)) {
      if (!isSugiRow(row) && !row.record_id.startsWith(relatedPrefix)) continue;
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
  return { notes: notes.size, hosts: hosts.size, relatedHosts: followupHosts.size };
}
