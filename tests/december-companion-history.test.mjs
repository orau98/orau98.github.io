import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import Papa from 'papaparse';
import { kamikiriNoteHistory, notesBeforeSupplement } from '../scripts/lib/decemberNoteHistory.mjs';

const read = file => {
  const raw = fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  const parsed = Papa.parse(raw, { header: true, skipEmptyLines: true });
  assert.deepEqual(parsed.errors, []);
  return parsed.data;
};
const rows = read('normalized_data/general_notes.csv');
const current = new Map(rows.map(row => [row.record_id, row]));
const prior = notesBeforeSupplement(current);

test('2,891 additional source rechecks are disjoint; every held record is unchanged', () => {
  const base = new Set(read('data/source_audits/general-note-original-recheck-2026-12-15.csv').map(r => r.row_id));
  const reviewed = new Set();
  let changed = 0;
  let held = 0;
  for (const label of ['kam-1066', 'hama779', 'jhj15', 'tama404', 'winter256', 'kiku25', 'pn32', 'aph242', 'sy27', 'px23', 'j22']) {
    for (const entry of read('data/source_audits/december-2026-12-15-' + label + '.csv')) {
      const id = entry.row_id;
      assert.ok(!base.has(id) && !reviewed.has(id), id);
      reviewed.add(id);
      if (entry.decision === 'correct') {
        changed += 1;
        assert.notDeepEqual(prior.get(id), current.get(id), id);
      } else {
        if (entry.decision === 'hold') held += 1;
        assert.deepEqual(prior.get(id), current.get(id), id);
      }
    }
  }
  assert.deepEqual([base.size, reviewed.size, changed, held], [4664, 2891, 406, 29]);
  for (const [id, row] of current) if (!reviewed.has(id)) assert.deepEqual(row, prior.get(id), id);
  const ref = 'note-literature-20261201-006';
  assert.equal(prior.get(ref).reference, 'kishida-2022-kunugia-hiratsuboi');
  assert.deepEqual(current.get(ref), { ...prior.get(ref), reference: 'sohn-2022-paralypusa-chinensis' });
});

test('2007 longhorn accounts: shared ecology, subspecies seasons, dead leaves and qualified type sex', () => {
  const history = kamikiriNoteHistory(rows);
  assert.equal(history.approved.size, 1066);
  for (const [subspecies, season] of [['okinoerabuensis', '4〜10月'], ['loochooana', '3〜12月']]) {
    const key = 'note-kamikiri-2007-sybra-ordinata-' + subspecies;
    const ecology = current.get(key + '-ecology');
    const emergence = current.get(key + '-emergence');
    assert.equal(history.prior.get(key + '-ecology').page, '540');
    assert.deepEqual([ecology.page, emergence.page, emergence.content], ['539', '540', season]);
    assert.match(ecology.content, /クワ科植物の枯枝/);
  }
  const foliage = current.get('note-kamikiri-unresolved-072');
  assert.equal(foliage.page, '575-576');
  assert.match(foliage.content, /枯葉の中/);
  const type = current.get('note-kamikiri-2007-batch-c-0011-ecology');
  assert.equal(type.page, '644');
  assert.match(type.content, /原記載では雄と推定/);
  assert.doesNotMatch(type.content, /雌/);
});

test('legacy rechecks reject reverted fields, duplicate IDs and partial successors without altering input', () => {
  const id = 'note-kamikiri-unresolved-072';
  const snapshot = structuredClone(rows);
  assert.equal(kamikiriNoteHistory([...prior.values()]), null);
  assert.throws(() => kamikiriNoteHistory(rows.filter(row => row.record_id !== id)), /Incomplete/);
  assert.throws(() => kamikiriNoteHistory([...rows, current.get(id)]), /Duplicate/);
  for (const field of ['reference', 'page', 'content', 'year', 'note_type', 'insect_id']) {
    const altered = rows.map(row => row.record_id === id ? { ...row, [field]: row[field] + '改' } : row);
    assert.throws(() => kamikiriNoteHistory(altered), /population mismatch/);
  }
  for (const key of [id, 'note-literature-20261201-006', 'note-KIRIGA-EMERGENCE-091', 'note-1004746', 'note-SCOLYT-KABE-1959-067', 'note-literature-20261201-077', 'note-aphid-guide-a007-species-21541-ecology', 'note-1005176', 'note-literature-20261201-013', 'note-literature2-20261201-035']) {
    const reverted = new Map(current);
    reverted.set(key, prior.get(key));
    assert.throws(() => notesBeforeSupplement(reverted), /population mismatch/);
  }
  assert.deepEqual(rows, snapshot);
});

test('primary papers distinguish specimen locality, the preceding species and generic host claims', () => {
  const records = read('data/source_audits/december-2026-12-15-pn32.csv');
  assert.equal(records.filter(r => r.status === 'original_native_xml_verified').length, 6);
  assert.equal(records.filter(r => r.status === 'original_image_verified').length, 26);
  const allogenes = current.get('note-literature-20261201-077');
  assert.match(allogenes.content, /日光市と福岡県添田町の英彦山/);
  const loricatus = current.get('note-literature-20261201-082');
  assert.equal(loricatus.page, '57');
  const piri = current.get('note-literature2-20261201-083');
  assert.match(piri.content, /広義の Nippolachnus piri の冬寄主/);
  assert.doesNotMatch(piri.content, /ナナカマドの葉裏での寄生記録/);
  assert.match(piri.content, /再同定は確認できない/);
});

test('aphid book: the season companion stays distinct from ecology and old broad names remain held', () => {
  const records = read('data/source_audits/december-2026-12-15-aph242.csv');
  assert.equal(new Set(records.map(r => r.source_account)).size, 232);
  assert.equal(records.filter(r => r.decision === 'hold').length, 9);
  assert.equal(records.filter(r => r.source_account === '161' && r.decision === 'hold').length, 4);
  const ecology = current.get('note-aphid-guide-a210-species-23140-ecology');
  assert.doesNotMatch(ecology.content, /有翅形/);
  assert.match(current.get(ecology.record_id + '-adult-season').content, /6月から10月/);
  assert.doesNotMatch(current.get('note-aphid-guide-a213-species-20981-ecology').content, /単性世代/);
  assert.match(current.get('note-aphid-guide-a214-species-20982-ecology').content, /トサカ状.*7月/);
  assert.doesNotMatch(current.get('note-aphid-guide-a224-species-23147-ecology').content, /1日/);
});

test('Sayabane: distinguish captures, feeding evidence, old marks and the stage of a date', () => {
  const entries = read('data/source_audits/december-2026-12-15-sy27.csv');
  for (const row of entries) {
    assert.match(row.evidence_url, /^https:\/\/coleoptera\.sakura\.ne\.jp\/SayabaneNS\//);
    assert.ok(row.source_taxon && row.target_taxon);
    assert.equal(row.old_year, current.get(row.row_id).year);
    assert.equal(row.old_year, row.new_year);
  }
  const cupes = current.get('note-1005178');
  assert.equal(cupes.page, '26-27');
  assert.match(cupes.content, /山梨県北杜市比志/);
  assert.doesNotMatch(cupes.content, /兵庫県/);
  for (const id of ['note-1005184', 'note-1005185']) {
    assert.match(current.get(id).content, /4月の食痕は前年/);
    assert.doesNotMatch(current.get(id).content, /4〜8月/);
  }
  assert.equal(current.get('note-1005197-adult-season').content, '成虫は6〜7月に出現する。');
  assert.doesNotMatch(current.get('note-1005197').content, /2020年/);
  assert.doesNotMatch(current.get('note-1005193-adult-season').content, /9月/);
  assert.equal(current.get('note-1005195').insect_id, 'species-H032');
  assert.deepEqual(entries.filter(r => r.decision === 'hold').map(r => r.row_id), ['note-1005199']);
});

test('nest-emerged adults are not described as directly observed larvae; native XML and PDF proof stay distinct', () => {
  const records = read('data/source_audits/december-2026-12-15-px23.csv');
  assert.equal(records.length, 23);
  assert.equal(records.filter(r => r.status === 'original_native_xml_verified').length, 23);
  assert.equal(records.filter(r => r.scope === 'original_xml_plus_corroborating_image').length, 6);
  const nest = current.get('note-literature-20261201-013');
  assert.match(nest.content, /西島ではオナガミズナギドリの巣から成虫が羽化/);
  assert.doesNotMatch(nest.content, /幼虫/);
  const evidence = records.find(r => r.row_id === nest.record_id);
  assert.match(evidence.corroboration, /10.18984\/lepid.65.2_73/);
  assert.equal(current.get('note-micro-20261201-01').page, '61,81');
  assert.equal(current.get('note-micro-20261201-02').page, '61,79–81');
  assert.equal(current.get('note-micro-20261201-03').page, '88–92');
});

test('journal note page is fixed against the named diagnosis rather than the acknowledgements page', () => {
  const records = read('data/source_audits/december-2026-12-15-j22.csv');
  assert.equal(records.length, 22);
  assert.equal(records.filter(r => r.status === 'original_image_verified').length, 22);
  const revised = records.filter(r => r.decision === 'correct');
  assert.equal(revised.length, 1);
  const [r] = revised;
  assert.equal(r.row_id, 'note-literature2-20261201-035');
  assert.equal(r.before, r.after);
  assert.equal(r.old_page, '66');
  assert.equal(current.get(r.row_id).page, '67');
  assert.equal(current.get(r.row_id).insect_id, 'species-0915');
  assert.match(records.find(v => v.insect_id === 'species-3302').corroboration, /10.11646[/]zootaxa.5311.2.6/);
});
