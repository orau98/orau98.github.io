import { audit as ecologyReview } from './helpers/adult-ecology-history.mjs';
const ecologyCorrections = new Map(ecologyReview.hosts.reviews.flatMap(r => r.rows).filter(r => r.before).map(r => [r.before.record_id, r]));
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import Papa from 'papaparse';
import { normalizeHostRecord } from '../src/utils/hostRecord.js';
import { projectInsectNotes } from '../src/utils/insectNoteRevisions.js';
import { getCompactReferenceMeta, getReferenceMetaList } from '../src/utils/sourceLinks.js';

const read = (relative) => fs.readFileSync(new URL(relative, import.meta.url), 'utf8');
const csv = read('../normalized_data/hostplants.csv');
const parsed = Papa.parse(csv, { header: true, skipEmptyLines: true });
const records = new Map(parsed.data.map((row) => [row.record_id, row]));
const verification = JSON.parse(read('../data/source_audits/host-record-recovery-2026-11-26.json'));
const followup = JSON.parse(read('../data/source_audits/host-record-followup.json'));

test('原典で再確認した食草データと公開CSVが一致する', () => {
  assert.deepEqual(parsed.errors, []);
  assert.equal(read('../public/hostplants.csv'), csv);
  for (const recordId of ['hostplant-902724', 'hostplant-902725']) {
    assert.equal(verification.records.filter(item => item.recordId === recordId).length, 1, recordId);
  }
  for (const item of verification.records) {
    if (item.after === null) {
      assert.equal(records.has(item.recordId), false, item.recordId);
      continue;
    }
    const fields = Papa.parse(item.after).data[0];
    const historical = Object.fromEntries(
      parsed.meta.fields.map((field, index) => [field, fields[index]]),
    );
    // The November fixture is preserved verbatim. On p. 464 the original
    // aphid guide limits the small colony statement to grass hosts, not elms.
    // This exact successor changes only the two erroneous notes, never the
    // historical row or any other field.
    const laterElmNotes = {
      'hostplant-902724': '初夏に葉に赤みをおびた虫癭を形成する',
      'hostplant-902725': '',
    };
    const reviewed = ecologyCorrections.get(item.recordId);
    if (reviewed) {
      assert.deepEqual(reviewed.before, historical, item.recordId);
      assert.deepEqual(records.get(item.recordId), reviewed.after ?? undefined, item.recordId);
      continue;
    }
    if (['host-nov26-source-H595-momi','host-nov26-source-0832-ooyomogi'].includes(item.recordId)) {
      const ledger=JSON.parse(read('../data/source_audits/short-source-host-original-2026-12-23.json'));
      const entries=ledger.changes.filter(x=>x.id===item.recordId);
      assert.equal(entries.length,1);
      const [entry]=entries;
      assert.deepEqual(entry.before,historical);
      assert.deepEqual(records.get(item.recordId),entry.after);
      if (item.recordId==='host-nov26-source-H595-momi') {
        assert.equal(entry.after.reference,'鈴木邦雄・南雅之 (2018) p. 18');
      } else {
        assert.equal(entry.after.observation_type,'文献（海外・明記）');
        assert.equal(entry.after.plant_part,'');
      }
    } else if (Object.hasOwn(laterElmNotes, item.recordId)) {
      assert.equal(historical.insect_id, 'species-21065');
      assert.equal(historical.reference, '日本原色アブラムシ図鑑');
      assert.equal(historical.plant_name, item.recordId === 'hostplant-902724' ? 'ハルニレ' : 'アキニレ');
      assert.equal(historical.notes, 'コロニーは小さい');
      assert.deepEqual(records.get(item.recordId), {
        ...historical,
        notes: laterElmNotes[item.recordId],
      }, item.recordId);
    } else {
      assert.deepEqual(records.get(item.recordId), historical, item.recordId);
    }
  }
});

test('チャマダラキリガの文献上の食樹と成虫の訪花を区別する', () => {
  const plantUse = parsed.data
    .filter((row) => row.insect_id === 'species-6041')
    .map(normalizeHostRecord);
  const visits = plantUse.filter((record) => record.isFlowerVisit);
  const feeds = plantUse.filter((record) => !record.isFlowerVisit);
  assert.deepEqual(feeds.map((record) => record.name).sort(), ['アカガシ', 'アラカシ']);
  // The original illustrated account (No. 416, pp. 165–166) lists exactly
  // these seven plants. Kaki is not in its flower list; the independent
  // literature-only oak records above remain distinct.
  assert.deepEqual(visits.map((record) => record.name).sort(),
    ['アオキ', 'アセビ', 'サザンカ', 'ツバキ', 'ツワブキ', 'ヒサカキ', 'ヤツデ'].sort());
  assert.ok(visits.every((record) => record.lifeStage === '成虫'
    && record.plantPart === '花'
    && record.reference === '花を訪れる蛾たち　知られざる姿を求めて'));
  for (const host of feeds) {
    assert.equal(host.observationType, '文献');
    assert.equal(host.lifeStage, '');
    assert.equal(host.plantPart, '');
    assert.match(host.notes, /発育段階・摂食部位・観察条件は未記載/);
    assert.match(host.notes, /Sohnほか（2005）は寄主植物を不明と記載/);
    const citation = getCompactReferenceMeta(host.reference);
    assert.equal(citation.location, 'p. 40');
    assert.match(citation.link, /Vol29_1\/kiberihamushi_29_1_34-49\.pdf#page=7$/);
  }
});

test('再確認した寄主記録と掲載頁を保持する', () => {
  for (const { recordId, reference } of followup.additions) {
    assert.equal(records.get(recordId)?.reference, reference, recordId);
    const citation = getCompactReferenceMeta(reference);
    assert.ok(citation.link, reference);
    if (/\bpp?\.\s+\d/.test(reference)) assert.match(citation.location, /\d/);
  }
});

test('宮古島の枯れ葉食とリュウキュウハマキの同定根拠を区別する', () => {
  const reared = normalizeHostRecord(records.get('host-recheck-1837-shimaguwa'));
  const pupalId = normalizeHostRecord(records.get('host-recheck-1837-adan'));
  assert.equal(reared.name, 'シマグワ');
  assert.equal(pupalId.name, 'アダン');
  assert.equal(reared.plantPart, '枯れ葉');
  assert.equal(pupalId.plantPart, '枯れ葉');
  assert.equal(reared.resourceType, 'substrate');
  assert.equal(pupalId.resourceType, 'substrate');
  assert.match(reared.notes, /1頭が羽化/);
  assert.match(pupalId.notes, /羽化せず、蛹の形態/);
});

test('富樫の旧同定を現在のネグロヒメハマキの食草に確定しない', () => {
  assert.equal(records.has('host-ok23-20260711-0004'), false);
  const noteCsv = read('../normalized_data/general_notes.csv');
  assert.equal(read('../public/general_notes.csv'), noteCsv);
  const note = Papa.parse(noteCsv, { header: true, skipEmptyLines: true }).data
    .find((row) => row.record_id === 'note-jhj120-gypsonoma-identification');
  assert.equal(note?.insect_id, 'species-2218');
  assert.equal(note.note_type, '生態情報');
  assert.match(note.content, /カワラハンノキ.*Gypsonoma distincta/);
  assert.match(note.content, /確認されていません/);
});

test('分類改訂で別種や別亜種とされた寄主を移さない', () => {
  const spruce = normalizeHostRecord(records.get('host-recheck-0985-picea'));
  assert.equal(spruce.name, 'ドイツトウヒ');
  assert.equal(spruce.observationType, '国外');
  assert.equal(records.get('host-recheck-21943-tabunoki')?.insect_id, 'species-21943');
  assert.equal(records.get('host-recheck-21943-sharinbai')?.insect_id, 'species-21943');
});

test('文献に記載された飼育と野外での食害を元の観察条件で保存する', () => {
  const reared = normalizeHostRecord(records.get('host-nov26-source-6025-hannoki-reared'));
  assert.equal(reared.observationType, '飼育');
  assert.equal(reared.plantPart, '');
  assert.match(getCompactReferenceMeta(reared.reference).link, /\.pdf#page=5$/);

  const flowerFeeder = normalizeHostRecord(records.get('host-nov26-source-6046-tsubaki-oshima'));
  assert.equal(flowerFeeder.lifeStage, '幼虫');
  assert.equal(flowerFeeder.plantPart, '花');
  assert.equal(flowerFeeder.isFlowerVisit, false);
  assert.match(getCompactReferenceMeta(flowerFeeder.reference).link, /5830\.pdf#page=1$/);
});

test('ウスイロアツバの削除された食樹を植物名として復元する', () => {
  const record = normalizeHostRecord(records.get('host-nov26-source-5293-momi'));
  assert.equal(record.name, 'モミ');
  assert.equal(record.lifeStage, '幼虫');
  assert.equal(record.plantPart, '葉');
  assert.equal(record.observationType, '文献');
  assert.equal(getCompactReferenceMeta(record.reference).location, 'p. 229');
});

test('図鑑の隣り合う欄の寄主を別種へ移さない', () => {
  const hosts = (insectId) => parsed.data
    .filter((row) => row.insect_id === insectId)
    .map(normalizeHostRecord)
    .filter((row) => !row.isFlowerVisit);
  assert.ok(!hosts('species-3868').some((record) => record.name === 'コメツガ'));
  assert.deepEqual(hosts('species-3869').map((record) => record.name), ['コメツガ']);
  const notes = Papa.parse(read('../normalized_data/general_notes.csv'), { header: true, skipEmptyLines: true });
  const original = notes.data.find((row) => row.record_id === 'note-1001649');
  assert.equal(original.content, '幼虫で越冬する。成虫は灯火に飛来し、昼間にも花を訪れて吸蜜する。');
  assert.match(projectInsectNotes([original])[0].content, /針葉樹を含む幅広い植物/);
  const habitat = notes.data.find((row) => row.record_id === 'note-nov26-source-0265-dead-cycas');
  assert.equal(habitat.note_type, '生態情報');
  assert.equal(getCompactReferenceMeta(habitat.reference).location, 'p. 124');
});

test('カラマツイトヒキハマキの正しい学名に原典の寄主を結び付ける', () => {
  const insectCsv = read('../normalized_data/insects.csv');
  assert.equal(read('../public/insects.csv'), insectCsv);
  const insects = Papa.parse(insectCsv, { header: true, skipEmptyLines: true });
  assert.deepEqual(insects.errors, []);
  const moth = insects.data.find((row) => row.japanese_name === 'カラマツイトヒキハマキ');
  assert.equal(moth.insect_id, 'species-1816');
  assert.equal(moth.scientific_name, 'Ptycholomoides aeriferana (Herrich-Schäffer, 1851)');
  const plants = parsed.data.filter((row) => row.insect_id === moth.insect_id);
  assert.deepEqual(plants.map((row) => row.plant_name).sort(), ['カラマツ', 'グイマツ']);
});

test('ワタムシの寄主を標本の同定・部位に基づいて表示する', () => {
  const hosts = parsed.data.filter((row) => row.insect_id === 'species-21047').map(normalizeHostRecord);
  assert.deepEqual(hosts.map(({ name, plantPart, lifeStage }) => [name, plantPart, lifeStage]), [
    ['ハルニレ', '葉', ''],
    ['キンミズヒキ', '根', '成虫'],
  ]);
  const citation = getCompactReferenceMeta(hosts[1].reference);
  assert.equal(citation.location, 'p. 52');
  assert.equal(citation.link, 'https://eprints.lib.hokudai.ac.jp/repo/huscap/all/9821/27_p37-106.pdf#page=17');
  assert.ok(!parsed.data.some((row) => row.insect_id === 'species-23149' && row.plant_family === 'ニレ科'));
  const notes = read('../normalized_data/general_notes.csv');
  assert.equal(read('../public/general_notes.csv'), notes);
  // 日本原色アブラムシ図鑑 p. 457: leaf-margin gall and undersurface
  // parasitism are distinct. Unknown summer host refers to this source only.
  const note = Papa.parse(notes, { header: true, skipEmptyLines: true }).data
    .find((row) => row.record_id === 'note-aphid-guide-a231-species-21047-ecology');
  assert.equal(note?.insect_id, 'species-21047');
  assert.equal(note.reference, '日本原色アブラムシ図鑑');
  assert.equal(note.page, '457');
  assert.match(note.content, /葉縁を巻いた偽虫癭をつくる。葉裏に寄生/);
  assert.match(note.content, /その後の世代の有翅形は夏寄主へ移住する/);
  assert.match(note.content, /秋にニレに戻って両性世代となる。図鑑では夏寄主を不明としている。$/);
});

test('西原の食樹記録をハネナガとヒロバに分けて保持する', () => {
  const hostRecords = (insectId) => parsed.data
    .filter((row) => row.insect_id === insectId)
    .map(normalizeHostRecord)
    .filter((row) => !row.isFlowerVisit);
  const hanenaga = hostRecords('species-6018');
  const hiroba = hostRecords('species-6019');
  assert.ok(!hanenaga.some((row) => row.name === 'ソメイヨシノ'));
  assert.ok(hiroba.some((row) => row.name === 'ソメイヨシノ' && row.observationType === '野外（国内）'));
  const fieldHosts = hanenaga.filter((row) =>
    row.observationType === '野外（国内）' && row.reference.includes('西原かよ子 (1995) p. 120'));
  assert.deepEqual(fieldHosts.map((row) => row.name).sort(), ['アラカシ', 'サカキ', 'ツバキ', 'ミミズバイ']);
  const reared = hanenaga.find((row) => row.name === 'サクラ類');
  assert.equal(reared.observationType, '飼育');
  assert.equal(reared.plantPart, '');
  const citations = getReferenceMetaList(reared.reference, { compact: true });
  assert.deepEqual(citations.map(({ location }) => location), ['p. 120']);
  assert.match(citations[0].link, /jhj183\.pdf#page=6$/);
});
