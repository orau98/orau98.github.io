import {projectMemo1PriorRows} from './helpers/fifteenth-memo1-successor.mjs';
import {projectText5Map} from './helpers/standard-moth-note-text5-successor.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import Papa from 'papaparse';
import { kamikiriNoteHistory, kanagawaNoteHistory, notesBeforeSourceRoleCorrections, notesBeforeSupplement } from '../scripts/lib/decemberNoteHistory.mjs';
import { notesBeforeSugi } from '../scripts/lib/sugi1987.mjs';

const read = file => {
  const raw = fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  const parsed = Papa.parse(raw, { header: true, skipEmptyLines: true });
  assert.deepEqual(parsed.errors, []);
  return parsed.data;
};
const allRows = projectMemo1PriorRows(read('normalized_data/general_notes.csv'),'general_notes');
const allNotes = new Map(allRows.map(row => [row.record_id, row]));
assert.equal(allNotes.size, allRows.length);
const current = notesBeforeSugi(notesBeforeSourceRoleCorrections(projectText5Map(allNotes)));
const rows = [...current.values()];
const prior = notesBeforeSupplement(current);

test('3,677 additional source rechecks are disjoint; only the two documented follow-ups resolve previous holds', () => {
  const base = new Set(read('data/source_audits/general-note-original-recheck-2026-12-15.csv').map(r => r.row_id));
  const reviewed = new Set();
  const citations = new Set(read('data/source_audits/december-2026-12-15-tama-citations14.csv')
    .map(entry => entry.row_id));
  const followups = new Set(read('data/source_audits/december-2026-12-15-kanagawa-clarifications2.csv')
    .map(entry => entry.row_id));
  let resolved = 0;
  let citationCount = 0;
  let changed = 0;
  let held = 0;
  for (const label of ['kam-1066', 'hama779', 'jhj15', 'tama404', 'winter256', 'kiku25', 'pn32', 'aph242', 'sy27', 'px23', 'j22', 'j15b', 'j14c', 'j1d', 'bt250', 'kh281', 'hh225']) {
    for (const entry of read('data/source_audits/december-2026-12-15-' + label + '.csv')) {
      const id = entry.row_id;
      assert.ok(!base.has(id) && !reviewed.has(id), id);
      reviewed.add(id);
      if (followups.has(id)) {
        assert.equal(label, 'kh281', id);
        assert.equal(entry.decision, 'hold', id);
        assert.notDeepEqual(prior.get(id), current.get(id), id);
        held += 1;
        resolved += 1;
      } else if (citations.has(id)) {
        assert.equal(label, 'tama404', id);
        assert.equal(entry.decision, 'retain', id);
        assert.notDeepEqual(prior.get(id), current.get(id), id);
        citationCount += 1;
      } else if (entry.decision === 'correct') {
        changed += 1;
        assert.notDeepEqual(prior.get(id), current.get(id), id);
      } else {
        if (entry.decision === 'hold') held += 1;
        assert.deepEqual(prior.get(id), current.get(id), id);
      }
    }
  }
  assert.deepEqual([base.size, reviewed.size, changed, held], [4664, 3677, 697, 116]);
  assert.equal(citationCount, 14);
  assert.equal(changed + citationCount, 711);
  assert.equal(resolved, 2);
  assert.equal(held - resolved, 114);
  assert.equal(changed + citationCount + resolved, 713);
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
  for (const key of [id, 'note-literature-20261201-006', 'note-KIRIGA-EMERGENCE-091', 'note-1004746', 'note-SCOLYT-KABE-1959-067', 'note-literature-20261201-077', 'note-aphid-guide-a007-species-21541-ecology', 'note-1005176', 'note-literature-20261201-013', 'note-literature2-20261201-035', 'note-literature-20261201-064', 'note-literature-20261201-016', 'note-literature-20261201-059', 'note-1005029', 'note-000508', 'note-000368']) {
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

test('Pulex Nycteola is not an article on Pyraloidea; pupation in gaps is retained', () => {
  const records = read('data/source_audits/december-2026-12-15-j15b.csv');
  assert.equal(records.length, 15);
  assert.equal(records.filter(r => r.status === 'original_image_verified').length, 15);
  const ref = 'note-literature-20261201-064';
  assert.equal(prior.get(ref).reference, 'matsui-yagi-2024-pyraloidea');
  assert.deepEqual(current.get(ref), { ...prior.get(ref), reference: 'matsui-oka-2024-nycteola' });
  assert.match(current.get('note-literature2-20261201-077').content, /子実体の内部や隙間に繭/);
  assert.equal(records.filter(r => r.insect_id === 'species-H032' && r.corroboration.includes('10.3897/zookeys.1215.134871')).length, 2);
});

test('journal page ranges begin at their own species; each dual reference is retained', () => {
  const records = read('data/source_audits/december-2026-12-15-j14c.csv');
  assert.equal(records.length, 14);
  assert.ok(records.every(r => r.status === 'original_image_verified' && r.before === r.after));
  assert.deepEqual(records.filter(r => r.decision === 'correct').map(r => [r.row_id, r.old_page, r.new_page]), [
    ['note-literature-20261201-016', '85-88', '86-89'],
    ['note-literature-20261201-017', '88-92', '89-92'],
  ]);
  const paired = records.filter(r => r.corroboration.includes('日本産蛾類標準図鑑3'));
  assert.deepEqual(paired.map(r => r.insect_id), ['species-0119', 'species-0238']);
  assert.ok(paired.every(r => /SHA256:[0-9a-f]{64}/.test(r.corroboration)));
  assert.match(current.get('note-literature-20261201-067').content, /餌は不明/);
});

test('Japanese Epicephala record and original authorship are both in the 2016 primary reference', () => {
  const id = 'note-literature-20261201-059';
  const audit = read('data/source_audits/december-2026-12-15-j1d.csv');
  assert.equal(audit.length, 1);
  const [r] = audit;
  assert.equal(r.scope, 'replacement_primary_full_note_not_old_facsimile');
  assert.equal(r.evidence_url, 'https://doi.org/10.3897/zookeys.568.6721');
  assert.match(r.prior_primary_image, /Plazi transcription only/);
  assert.equal(prior.get(id).reference, 'zhang-et-al-2012-epicephala');
  assert.equal(prior.get(id).year, '2012');
  assert.equal(prior.get(id).page, '50');
  assert.deepEqual(current.get(id), { ...prior.get(id), reference: 'kawakita-kato-2016-epicephala', year: '2016', page: '107-108' });
  assert.match(current.get(id).content, /Kawakita & Kato \(2016\)/);
});

test('250 butterfly notes: source folios, two distinct plants, adjacent taxa, observation versus rearing', () => {
  const rows = read('data/source_audits/december-2026-12-15-bt250.csv');
  assert.equal(rows.length, 250);
  assert.equal(rows.filter(row => row.prior_t2_note_review === '1').length, 19);
  assert.equal(rows.filter(row => row.prior_t2_proposal_included === '1').length, 4);
  assert.equal(rows.filter(row => row.prior_taxonomy_context_only === '1').length, 17);
  assert.equal(rows.filter(row => row.prior_taxonomy_context === '1').length, 24);
  assert.equal(rows.filter(row => row.corroboration).length, 8);
  for (const row of rows) {
    assert.equal(row.source, '日本産蝶類標準図鑑');
    assert.notEqual(row.source_sha256, row.historical_pdf_sha256);
    const scans = [...new Set(row.printed_page.split('-').map(p => Math.floor(Number(p) / 2) + 2))];
    assert.equal(scans.join('–'), row.pdf_page, row.row_id);
    assert.equal(row.evidence_page_sha256.split(';').length, scans.length);
    if (row.decision !== 'hold') assert.equal(row.new_page, row.printed_page, row.row_id);
    if (row.before !== row.after) assert.equal(row.decision, 'correct');
  }
  const blue = current.get('note-000248');
  assert.deepEqual(blue, { ...prior.get(blue.record_id), page: '152',
    content: prior.get(blue.record_id).content.replace('タラノウツギ', 'タラノキとウツギ') });
  const peacock = current.get('note-1005092');
  assert.equal(peacock.insect_id, 'species-20315');
  assert.equal(peacock.note_type, '生態情報');
  assert.equal(peacock.page, '191');
  assert.match(peacock.content, /飼育室での記録/);
  const wild = [...current.values()].filter(r => r.insect_id === peacock.insect_id && r.note_type === '出現時期');
  assert.deepEqual(wild.map(r => [r.record_id, r.content]), [['note-1005088', '6～8月、8～9月']]);
  assert.match(current.get('note-1004990').content, /西宮市では11月/);
  assert.match(current.get('note-1005026').content, /大隅・薩摩両半島南部/);
  assert.match(current.get('note-1005114').content, /2〜11月/);
  assert.match(current.get('note-1004999').content, /5月下旬〜6月、8〜9月、10〜11月/);
  assert.equal(rows.find(r => r.row_id === 'note-1005113').decision, 'hold');
  assert.deepEqual(current.get('note-1005113'), prior.get('note-1005113'));
  assert.match(current.get('note-1005125').content, /西表島/);
  assert.doesNotMatch(current.get('note-1005125').content, /6.*7月/);
});

test('Kanagawa Chuho: corrected section folios, larvae, linked taxon treatments and held scope', () => {
  const batch = read('data/source_audits/december-2026-12-15-kh281.csv');
  assert.equal(batch.length, 281);
  for (const [count, predicate] of [
    [20, e => e.scope === 'replacement_source_original_full_note'],
    [3, e => e.scope === 'alternative_source_unresolved'],
    [18, e => e.scope === 'printed_note_different_classification_or_mapping'],
    [25, e => e.new_reference !== e.source],
    [74, e => e.new_year !== e.old_year],
    [80, e => e.new_page !== e.old_page],
    [20, e => e.before !== e.after],
    [13, e => e.prior_k1_edit_fields],
    [1, e => e.prior_k46_edit_fields],
  ]) assert.equal(batch.filter(predicate).length, count);
  for (const [id, text] of [['note-900003', '5-6月'], ['note-900004', '5-7月'], ['note-900005', '8月']]) {
    assert.equal(prior.get(id).note_type, '出現時期');
    const note = current.get(id);
    assert.equal(note.note_type, '生態情報');
    assert.equal(note.content, '幼虫期：' + text + '。');
    assert.equal(note.year, '2006');
  }
  assert.equal(prior.get('note-000508').year, '1885');
  assert.equal(current.get('note-000508').year, '2006');
  assert.match(current.get('note-000510').content, /採集された。食草としてのマサキには疑問符/);
  assert.match(current.get('note-000541').content, /クサスギカズラ/);
  assert.doesNotMatch(current.get('note-hamushi6-audit-20260712-0014').content, /；。/);
  assert.equal(current.get('note-hamushi6-audit-20260712-0053').page, '39');
  assert.equal(current.get('note-20260508-hostecology-020').page, '40-41');
  assert.equal(batch.find(x => x.row_id === 'note-20260508-hostecology-003').decision, 'hold');
  for (const id of ['note-000559',
    'note-hamushi6-audit-20260712-0082', 'note-hamushi6-audit-20260712-0098']) {
    assert.equal(batch.find(x => x.row_id === id).decision, 'hold', id);
    assert.deepEqual(current.get(id), prior.get(id), id);
  }
});

test('handbook separates printed periods, generations, ambiguous names and duplicate-ID candidates', () => {
  const entries = read('data/source_audits/december-2026-12-15-hh225.csv');
  assert.equal(entries.length, 225);
  assert.equal(new Set(entries.map(e => e.manual_account)).size, 203);
  assert.equal(new Set(entries.map(e => e.source_sha256)).size, 44);
  const map = new Map(entries.map(e => [e.row_id, e]));
  for (const [grain, n] of [
    ['adult_period', 200], ['generation_not_month', 2], ['source_no_month', 13],
    ['pest', 1], ['alternate_period', 9],
  ]) assert.equal(entries.filter(e => e.claim_grain === grain).length, n);
  for (const row of entries) {
    assert.equal(row.before, row.after);
    if (row.claim_grain === 'alternate_period') {
      assert.equal(row.decision, 'hold');
      const target = map.get(row.companion_note);
      assert.ok(target && target.insect_id !== row.insect_id);
      assert.equal(target.insect_id, row.companion_insect);
      assert.equal(target.manual_account, row.manual_account);
      assert.equal(target.source_sha256, row.source_sha256);
      assert.equal(target.before, row.before.replace('~', '〜'));
    }
    if (row.claim_grain === 'source_no_month') {
      assert.equal(row.decision, 'hold');
      assert.equal(row.before, '不明');
    }
  }
  for (const key of ['note-000410', 'note-000491', 'note-000501']) {
    assert.equal(map.get(key).decision, 'hold');
    assert.deepEqual(current.get(key), prior.get(key));
  }
  assert.deepEqual(current.get('note-000368'), {
    ...prior.get('note-000368'), page: '62', year: '2014',
  });
  assert.equal(current.get('note-000368').insect_id, 'species-H330');
  assert.equal(current.get('note-000368').note_type, '生態情報');
  assert.equal(current.get('note-000369').content, '6〜11月');
  assert.equal(current.get('note-000351').content, '4〜5月、8月（山地では6〜7月、9〜10月）');
  assert.equal(current.get('note-hhb-audit-20260712-0043').content, '沖縄本島：2〜6月（他時期は不明）');
});

test('Lema: three replacement citations supported by original spelling or published synonymy', () => {
  const batch = read('data/source_audits/december-2026-12-15-kh281.csv');
  for (const [id, species, page, author, count] of [
    ['note-000553', 'species-H697', '4', 'Baly', 6],
    ['note-000554', 'species-H697', '4', 'Baly', 6],
    ['note-000548', 'species-H693', '5', 'Pic', 2],
  ]) {
    const old = prior.get(id);
    assert.equal(old.insect_id, species);
    assert.equal(old.year, author);
    assert.equal(old.reference, 'ハムシハンドブック');
    assert.deepEqual(current.get(id), { ...old, page, year: '2006',
      reference: '神奈川虫報 (156): 日本産ハムシ科生態覚書 (1)' });
    const check = batch.find(item => item.row_id === id);
    assert.equal(check.changed_fields, 'reference;page;year');
    assert.equal(check.scope, 'replacement_source_original_full_note');
    const evidence = JSON.parse(check.corroboration);
    assert.equal(evidence.length, count);
    assert.ok(evidence.every(item => item.url && item.page_or_locator && item.finding &&
      /^[a-f0-9]{64}$/.test(item.sha256)));
  }
  assert.equal(current.get('note-000554').content, '4-9月');
  assert.equal(current.get('note-000548').content, '食葉性。');
  assert.equal(batch.find(x => x.row_id === 'note-000564').decision, 'hold');
});

test('jewel citation layer: 14 existing rows, 8 taxa; nomenclatural dates are not publication dates', () => {
  const evidence = read('data/source_audits/december-2026-12-15-tama-citations14.csv');
  const expected = new Map([
    ['species-10001', ['1895', '108', '']],
    ['species-10002', ['1867', '108-109', '109']],
    ['species-10003', ['1972', '109', '109']],
    ['species-10004', ['1873', '109', '109']],
    ['species-10005', ['1985', '109', '109']],
    ['species-10008', ['1890', '112', '112']],
    ['species-10009', ['1837)', '112', '112']],
    ['species-10010', ['1873', '', '112']],
  ]);
  const atlas = read('data/source_audits/december-2026-12-15-tama404.csv');
  const ids = new Set(evidence.map(entry => entry.row_id));
  assert.equal(atlas.length, 404);
  assert.equal(evidence.length, 14);
  assert.equal(ids.size, 14);
  assert.deepEqual(new Set(evidence.map(entry => entry.insect_id)), new Set(expected.keys()));
  assert.deepEqual(ids, new Set(atlas.filter(x => prior.get(x.row_id).year).map(x => x.row_id)));
  assert.equal(evidence.filter(x => x.legacy_action_id).length, 5);
  for (const { row_id: id } of evidence) {
    const old = prior.get(id);
    const [original, ecology, season] = expected.get(old.insect_id);
    const page = old.note_type === '生態情報' ? ecology : season;
    assert.ok(page, id);
    assert.equal(old.reference, '日本産タマムシ大図鑑', id);
    assert.equal(old.year, original, id);
    assert.equal(old.page, '', id);
    assert.deepEqual(current.get(id), { ...old, page, year: '2013' }, id);
  }
  const id = evidence[0].row_id;
  for (const key of ['year', 'page', 'content', 'insect_id']) {
    const changed = new Map(current);
    changed.set(id, { ...current.get(id), [key]: key === 'year' ? prior.get(id).year : '' });
    assert.throws(() => notesBeforeSupplement(changed), /population mismatch/);
  }
  assert.equal(current.get('note-tamamushi-10010-ecology-e77e6a892e63').year, '');
});

test('Kanagawa 156: isolate overseas subspecies and restore the Oulema account crossing pp. 7–8', () => {
  const evidence = read('data/source_audits/december-2026-12-15-kanagawa-clarifications2.csv');
  assert.deepEqual(evidence.map(e => [e.old_insect_id, e.new_insect_id, e.legacy_line, e.new_page]), [
    ['species-H707', 'species-H707', '678', '5'],
    ['species-H685', 'species-H713', '647', '7-8'],
  ]);
  const beetle = current.get('note-000564');
  assert.equal(beetle.insect_id, 'species-H707');
  assert.equal(beetle.content, '亜種 unicolor は国外でラン科を食べると報告されている。');
  assert.equal(prior.get('note-000564').year, 'Clark');
  const lily = current.get('note-20260508-hostecology-001');
  const rice = current.get('note-20260508-hostecology-003');
  assert.equal(lily.insect_id, 'species-H685');
  assert.equal(lily.page, '6');
  assert.match(lily.content, /地中の白い繭/);
  assert.equal(rice.insect_id, 'species-H713');
  assert.equal(rice.content, prior.get(rice.record_id).content);
  assert.match(rice.content, /葉上あるいは地表の白い繭/);
  assert.equal(rows.filter(r => r.insect_id === rice.insect_id && r.content === rice.content).length, 1);
  assert.ok(!rows.some(r => r.insect_id === lily.insect_id && r.content === rice.content));
  for (const e of evidence) {
    const row = current.get(e.row_id);
    assert.equal(row.reference, '神奈川虫報 (156): 日本産ハムシ科生態覚書 (1)');
    assert.equal(row.year, '2006');
    assert.equal(row.page, e.new_page);
    const tampered = rows.map(r => r.record_id === e.row_id ? prior.get(e.row_id) : r);
    assert.throws(() => kanagawaNoteHistory(tampered));
    assert.throws(() => notesBeforeSupplement(new Map(tampered.map(r => [r.record_id, r]))));
  }
  const { prior: history } = kanagawaNoteHistory(rows);
  for (const e of evidence) assert.deepEqual(history.get(e.row_id), prior.get(e.row_id));
  const earlierCorrection = current.get('note-900002');
  assert.equal(earlierCorrection.reference, rice.reference);
  assert.equal(earlierCorrection.page, '5');
  assert.equal(earlierCorrection.year, '2006');
  assert.equal(earlierCorrection.content, current.get('note-000559').content);
  assert.notEqual(earlierCorrection.reference, current.get('note-000559').reference);
  for (const id of ['note-000559', 'note-000393', 'note-000394']) {
    assert.deepEqual(current.get(id), prior.get(id));
  }
});

test('イツホシシロカミキリの統合後も原典の2記録を旧IDで再現できる', () => {
  const ids = ['note-kamikiri-comprehensive-65f1477e55b13e', 'note-kamikiri-comprehensive-765de70253343d'];
  const history = kamikiriNoteHistory(allRows);
  for (const id of ids) {
    assert.equal(allNotes.get(id).insect_id, 'species-22706');
    assert.deepEqual(history.approved.get(id), allNotes.get(id));
    assert.equal(current.get(id).insect_id, 'species-22707');
  }
  const partial = allRows.map(row => row.record_id === ids[0] ? { ...row, insect_id: 'species-22707' } : row);
  assert.throws(() => kamikiriNoteHistory(partial), /Incomplete bilobus merge/);
});
