import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import Papa from 'papaparse';
import { attachPlantDiagnosticAccounts } from '../scripts/lib/plantDiagnosticAccounts.mjs';
import { readPlantNameAudit, replayPlantNames } from '../scripts/lib/plantNameHistory.mjs';
import { projectPendingRebasedFile } from '../scripts/lib/pendingEightHistory.mjs';
import { getSourceLink } from '../src/utils/sourceLinks.js';
import { getPlantProfileBucketFile } from '../src/utils/speciesRecordKey.js';
import { buildPlantProfileFacts, plantProfilePresentation } from '../src/utils/plantProfileFacts.js';
import { plantProfileReferences } from '../src/utils/plantProfileText.js';
import { getPlantTaxonKind } from '../src/utils/plantClassification.js';
import { getPlantWithdrawal, WITHDRAWN_PLANT_RECORDS } from '../src/utils/withdrawnPlantRecords.js';
import { getFormerPlantTarget } from '../src/utils/formerPlantRoutes.js';

const audit = JSON.parse(readFileSync('data/source_audits/plant-profile-coverage-2026-12-27.json', 'utf8'));
const accounts = Papa.parse(readFileSync(audit.file, 'utf8'), { header: true, skipEmptyLines: true }).data;

test('植物の詳細と分割データの両方で、種の識別点が特徴の冒頭にあり、出典が引ける', () => {
  const dir = mkdtempSync(join(tmpdir(), 'plant-coverage-'));
  try {
    execFileSync(process.execPath, ['scripts/build-data-lite.mjs'], {
      env: { ...process.env, DATA_LITE_OUT_DIR: dir }, encoding: 'utf8',
    });
    const read = name => JSON.parse(readFileSync(join(dir, name), 'utf8'));
    const details = read('plant-details.json');
    const lite = read('plant-details-lite.json');
    assert.deepEqual(Object.keys(lite).sort(), Object.keys(details).sort());
    const buckets = new Map();
    for (const [name, entry] of Object.entries(details)) {
      const profile = entry.profile;
      const id = lite[name].profile;
      assert.deepEqual(entry.nameNote, lite[name].nameNote, name);
      assert.deepEqual(entry.additionalProfiles, lite[name].additionalProfiles, name);
      if (!profile) {
        assert.ok(!entry.scientificName && !id, name);
        continue;
      }
      assert.ok(!getPlantTaxonKind(name), name);
      if (!buckets.has(id)) buckets.set(id, read(getPlantProfileBucketFile(id - 1)));
      assert.deepEqual(buckets.get(id)[name], profile, name);
      const key = profile.identification;
      if (key) {
        assert.match(key.kind, /^species_(?:reference|key|account)$/, name);
        assert.ok(key.name === name || key.name === profile.sourcePlantName, name);
      }
      const facts = buildPlantProfileFacts(profile, false);
      const { paragraphs, heading, fields } = plantProfilePresentation(facts, false);
      const lead = facts.find(fact => fact.key === (key ? 'identification' : 'distinguishingFeatures'));
      assert.ok(lead?.value.trim(), name);
      assert.equal(heading, '特徴', name);
      assert.equal(paragraphs.join('\n'), lead.value, name);
      assert.ok(!fields.includes(lead), name);
      assert.ok(plantProfileReferences(profile)[0]?.source, name);
    }
    for (const row of accounts) {
      const entry = details[row.plant_name];
      const key = entry.profile.identification;
      assert.equal(key.text, row.text);
      assert.equal(key.name, row.plant_name);
      assert.equal(entry.scientificName || key.referenceTaxon, row.scientific_name);
      const primary = plantProfileReferences(entry.profile)[0];
      assert.equal(primary.source, row.source, row.plant_name);
      if (key.reference) assert.equal(primary.url, row.url);
      else assert.equal(key.printedPage, row.printed_page);
    }
    // 検索表と本文の頁、新旧の出典、原文に残す未確定の属名。
    for (const [name, keyPage, descriptionPage] of [['ウエツアザミ', '492', '502'], ['アカガシ', '560', '562']]) {
      const refs = plantProfileReferences(details[name].profile);
      assert.equal(refs.length, 1);
      assert.ok(refs[0].notes[0].includes(keyPage + '頁'));
      assert.ok(refs[0].notes[1].includes(descriptionPage + '頁'));
    }
    assert.equal(details.ミズハッカ.profile.identification.referenceTaxon, 'Mentha aquatica');
    assert.ok(!details.ミズハッカ.scientificName);
    assert.equal(details.ホソバアカザ.scientificName, 'Chenopodium stenophyllum');
    assert.equal(details.トカチヤナギ.scientificName, 'Salix cardiophylla');
    assert.deepEqual(details.オオバヤナギ類.nameNote.compare, ['トカチヤナギ']);
    assert.notEqual(details.コケモモ属.profile, details.コケモモ.profile);
    for (const { name, before, after } of audit.alias_corrections) {
      assert.ok(details[name].aliases.includes(after));
      assert.ok(!details[name].aliases.includes(before));
    }
    for (const name of ['ユノミネシダ', 'コウシュンシダ']) {
      assert.equal(details[name].family, 'コバノイシカグマ科');
    }
    const { notes } = plantProfileReferences(details.ツルナシコアゼガヤツリ.profile)[0];
    assert.match(notes[0], /260頁.*ツルナシコアゼガヤツリ/);
    assert.match(notes[1], /比較.*261頁.*ヒメガヤツリ/);
    assert.match(details.オオクグ.profile.identification.text, /葉鞘/);
    assert.match(getPlantWithdrawal('クマゼミ').description, /ツクツクボウシ/);
    assert.match(getPlantWithdrawal('ヒグラシ').description, /寄生/);
    assert.equal(getPlantWithdrawal('貯蔵穀物').links.length, 2);
    assert.ok(!details.Calamintha属.profile);
    assert.match(details.Calamintha属.nameNote.text, /カラミンタ属/);
    assert.match(getPlantWithdrawal('モクレン科').description, /モンゴリナラ/);
    assert.equal(details.マリーゴールド.profile.identification.referenceTaxon, 'Tagetes patula');
    // 同じ種の別変種に、基準変種の分布・開花期や草丈を引き継がせない。
    for (const [variety, typical, range, typicalRange] of [
      ['ヒゴスミレ', 'ナンザンスミレ', /本州（秋田県以南）・四国・九州/, /対馬/],
      ['キケマン', 'ツクシキケマン', /本州（宮城県以西）〜琉球/, /中国地方/],
      ['オオツメクサ', 'ノハラツメクサ', /日本全国に広く帰化/, /北海道・本州/],
    ]) {
      const a = details[variety];
      const b = details[typical];
      assert.notEqual(a.scientificName, b.scientificName);
      assert.ok(!a.aliases.includes(typical) && !b.aliases.includes(variety));
      assert.equal(a.profile.identification.name, variety);
      assert.equal(b.profile.identification.name, typical);
      assert.match(a.profile.distribution, range);
      assert.match(b.profile.distribution, typicalRange);
      assert.equal(a.profile.flowerPeriod, '');
      assert.equal(a.profile.height, '');
      assert.ok(b.profile.flowerPeriod && b.profile.height);
    }
    assert.ok(details.ナンザンスミレ.aliases.includes('トウカンスミレ'));
    assert.ok(details.ツクシキケマン.aliases.includes('ジュズミキケマン'));
    assert.deepEqual(details.ミヤマエンレイソウ.aliases, ['シロバナエンレイソウ', 'ミヤマエンレイソウ']);
    assert.ok(!details.エゾノミヤマエンレイソウ.aliases.includes('シロバナエンレイソウ'));
    assert.equal(details.オガサワラハマユウ.scientificName, 'Crinum gigas');
    assert.match(details.オガサワラハマユウ.profile.identification.text, /20〜30cm/);
    assert.match(details.タイワンハマオモト.profile.identification.text, /7〜12cm/);
    assert.ok(!details.タイワンハマオモト.profile.distribution);
    assert.equal(details.チンゲンサイ.scientificName, details.タイサイ.scientificName);
    assert.match(details.チンゲンサイ.profile.identification.text, /葉柄は淡い緑色/);
    assert.match(details.タイサイ.profile.identification.text, /白/);
    assert.equal(details.ノラニンジン.scientificName, 'Daucus carota');
    assert.notEqual(details.ニンジン.scientificName, details.ノラニンジン.scientificName);
    assert.match(details.キハダ.profile.habitat, /^山地の林内/);
    assert.equal(details.キハダ.additionalProfiles[0].scientificName, 'Phellodendron amurense var. lavallei');
    assert.match(details.キハダ.additionalProfiles[0].distribution, /北海道・東北地方・中部地方北部/);
    assert.match(plantProfileReferences(details.ミヤギノハギ.profile)[1].notes[0], /467・468頁/);
    assert.match(details.イタヤカエデ.profile.distribution, /岩手県以南/);
    for (const name of ['タイツリオウギ', 'クロヅル', 'ミクリ', 'ミシマサイコ']) {
      const profile = details[name].profile;
      assert.match(plantProfileReferences(profile)[1].notes[0], /分布（旧分類）/);
      assert.equal(buildPlantProfileFacts(profile, false).find(f => f.key === 'distribution').label, '分布（旧分類）');
    }
    for (const name of [
      'トリカブト類', 'ブドウ', 'ポプラ', 'クロタラリア', 'バーベナ', 'ハナダイコン', 'カボチャ',
      'クワ', 'クワ類', 'サクラ', 'カシ', 'ツツジ', 'スゲ類',
    ]) {
      assert.ok(details[name].nameNote.compare.length, name);
      assert.ok(!details[name].profile && !details[name].scientificName, name);
    }
    assert.deepEqual(details.カシ.nameNote.compare, ['アカガシ', 'アラカシ', 'シラカシ']);
    assert.match(details.クワ.nameNote.text, /ヤマグワ.*別の項目/);
    assert.match(details.クワ類.nameNote.text, /クワ科.*ハチジョウグワ/);
    for (const [oldName, name] of Object.entries({
      スゲ: 'スゲ類', タケ: 'タケ類', 木や草本: '低木や草本', テウチグルミ: 'カシグルミ',
      アカネ科ヤエムグラ属: 'ヤエムグラ属', タデ科ギシギシ属: 'ギシギシ属',
    })) {
      assert.ok(!details[oldName] && details[name]);
      assert.equal(getFormerPlantTarget(oldName, 'ja'), name);
    }
    assert.deepEqual(getPlantWithdrawal('マングローブ').links.map(link => link.label),
      ['リュウキュウフトスジエダシャク', 'メヒルギ', 'オヒルギ', 'オオバヒルギ', 'シシアクチ']);
    assert.match(details.ネザサ.nameNote.text, /Pleioblastus variegatus/);
    assert.match(details.アレチマツヨイグサ.nameNote.text, /Oenthera biennis（原文のまま）/);
    for (const name of WITHDRAWN_PLANT_RECORDS.keys()) {
      assert.ok(!details[name], name);
      assert.ok(getPlantWithdrawal(name).links.length);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('食草名・観察条件の修正前後を全行で再現し、野外記録と図鑑の記述を分ける', () => {
  const live = readFileSync('normalized_data/hostplants.csv');
  assert.deepEqual(live, readFileSync('public/hostplants.csv'));
  const csv = projectPendingRebasedFile('normalized_data/hostplants.csv', live, { strict: true, liveOnly: true });
  assert.throws(() => projectPendingRebasedFile('normalized_data/hostplants.csv', Buffer.concat([live, Buffer.from(' ')]), { strict: true, liveOnly: true }));
  const prior = replayPlantNames(csv, { reverse: true });
  assert.notDeepEqual(prior, csv);
  assert.deepEqual(replayPlantNames(prior), csv);
  assert.throws(() => replayPlantNames(csv.toString().replace('ツクツクボウシ', 'クマゼミ'), { reverse: true }));
  const { records } = readPlantNameAudit();
  const links = records.filter(row => row.source_url);
  assert.ok(links.length);
  for (const row of links) {
    assert.equal(getSourceLink(row.reviewed.reference), row.source_url, row.record_id);
    assert.ok(row.printed_page && row.source_title);
  }
  const rows = Papa.parse(csv.toString(), { header: true, skipEmptyLines: true }).data;
  const beetle = rows.filter(row => row.insect_id === 'species-H540');
  const field = beetle.filter(row => row.reference.startsWith('中原・奥田 (1961)'));
  assert.equal(field.length, 11);
  assert.ok(field.every(row => row.observation_type === '野外（国内）'));
  for (const tree of ['アカマツ', 'クロマツ', 'スギ', 'ヒノキ']) {
    assert.ok(field.some(row => row.plant_name === tree));
  }
  const pooled = beetle.filter(row => ['マツ類', 'スギ類'].includes(row.plant_name));
  assert.equal(pooled.length, 4);
  assert.ok(pooled.every(row => row.observation_type === '文献' && !row.life_stage && !row.plant_part));
  const moth = rows.filter(row => row.insect_id === 'species-5612');
  assert.deepEqual(moth.map(row => row.plant_name), ['ヌマヤマアワ', 'ミクリ属']);
  assert.ok(moth.every(row => row.observation_type === '文献（海外・明記）' && !row.plant_part));
  const guide = (id, volume = 1) => rows.filter(row =>
    row.insect_id === 'species-' + id && row.reference === '日本産蛾類標準図鑑' + volume);
  assert.ok(!rows.some(row => row.record_id === 'hostplant-901421'));
  assert.ok(!rows.some(row => row.plant_name === 'トリカブト'));
  assert.ok(!guide(4712, 2).some(row => row.plant_name === 'ブドウ'));
  assert.ok(guide(4712, 2).some(row => row.plant_name === 'ツタ'));
  assert.equal(guide(1012, 3).find(row => row.plant_name === 'ブドウ').plant_part, '果実');
  const [aspen] = rows.filter(row => row.insect_id === 'species-1630');
  assert.equal(aspen.observation_type, '野外（国外）');
  assert.equal(aspen.plant_part, '幹');
  assert.equal(aspen.plant_name, 'ヨーロッパヤマナラシ');
  assert.equal(getSourceLink(aspen.reference), 'https://lepiforum.org/wiki/page/Acossus_terebra');
  assert.deepEqual(guide(3879).map(row => row.plant_name).sort(),
    ['ブナ科', 'ニレ科', 'ムクロジ科', 'カバノキ科', 'クルミ科', 'ツツジ科', 'クヌギ', 'コナラ'].sort());
  assert.deepEqual(guide(3541).filter(row => row.observation_type === '採集植物').map(row => row.plant_name),
    ['マユミ', 'ウラジロヨウラク']);
  assert.deepEqual(guide(4652, 2).map(row => row.plant_name), ['カエデ属']);
  assert.equal(guide(5521, 2).find(row => row.plant_name === 'キンキジュ').observation_type, '文献（海外・明記）');
  assert.equal(guide(3624).find(row => row.plant_name === 'ツルフジバカマ').observation_type, '飼育');
  const parts = row => [row.plant_name, row.plant_part];
  assert.deepEqual(guide('0685', 3).map(parts), [['クルミ', '頂芽'], ['ヤチダモ', '頂芽・葉柄']]);
  assert.deepEqual(guide(1017, 3).map(parts), [['クルミ', '果実'], ['マタタビ', '果実の虫こぶ']]);
  assert.deepEqual(guide(4882, 2).map(r => r.plant_name), ['ミズナラ', 'カバノキ属', 'キイチゴ属']);
  assert.deepEqual(guide(5692, 2).filter(r => r.observation_type === '文献（海外・明記）').map(r => r.plant_name),
    ['ナナカマド', 'ナラ類', 'カンバ類', 'サクラ類']);
  assert.equal(guide(3693)[0].plant_name, 'カシワ');
  const reared = guide(4849, 2);
  assert.equal(reared.length, 11);
  assert.equal(new Set(reared.map(r => r.plant_name)).size, reared.length);
  assert.ok(reared.every(r => r.observation_type === '飼育'));
  assert.deepEqual(rows.filter(r => r.insect_id === 'species-3679' && r.reference.startsWith('日本産蛾類標準図鑑1'))
    .map(r => r.plant_name).sort(), ['オオバヒルギ', 'オヒルギ', 'シシアクチ', 'メヒルギ']);
  const handbook = id => rows.filter(r => r.reference === 'ハムシハンドブック' && r.insect_id === 'species-H' + id);
  assert.deepEqual(handbook(276).map(r => [r.plant_name, r.observation_type, r.life_stage, r.plant_part]),
    [['サクラ', '文献', '幼虫', '葉'], ['トサミズキ', '文献', '幼虫', '葉']]);
  assert.ok(rows.some(r => r.insect_id === 'species-0122' && r.plant_name === 'サクラ'
    && r.reference === 'owada-et-al-2006-imperial-palace-moths p. 41' && r.observation_type === '野外（国内）'));
  assert.deepEqual(handbook(470).map(r => r.plant_name), ['タケ類', 'メダケ', 'マザサ']);
  assert.equal(handbook(964).length, 2);
  assert.ok(handbook(964).every(r => r.notes.includes('亜種の区別なし')));
  const longhorns = rows.filter(r => r.reference === '日本産カミキリムシ');
  const idsFor = name => longhorns.filter(r => r.plant_name === name).map(r => r.insect_id).sort();
  assert.deepEqual(idsFor('ハチジョウグワ'), [21954, 21955, 21956, 22054, 22499, 22854].map(id => 'species-' + id));
  for (const name of ['ヤマグワ', 'クワ', 'クワ類']) {
    const group = longhorns.filter(r => r.plant_name === name);
    const doubtful = group.filter(r => r.observation_type === '摂食未確認');
    assert.deepEqual(doubtful.map(r => r.insect_id), ['species-22993']);
    assert.match(doubtful[0].notes, /誤同定/);
    assert.ok(!idsFor(name).includes('species-22463'));
    if (name !== 'クワ類') assert.ok(idsFor(name).includes('species-22969'));
  }
  assert.equal(idsFor('クワ類').length, 28);
  assert.ok(idsFor('クワ類').includes('species-22631'));
  const asaperda = longhorns.filter(r => r.plant_name === 'クワ類' &&
    ['species-22569', 'species-22570', 'species-22571', 'species-22572'].includes(r.insect_id));
  assert.equal(asaperda.length, 4);
  assert.ok(asaperda.every(r => r.notes.includes('亜種の区別なし')));
});

test('別種への転記・根拠のない頁・出典の重複・未完の識別文を拒む', () => {
  const review = audit.reviews.find(r => r.kind === 'species_reference' && !r.book && !r.site_scientific_name);
  const name = review.name;
  const row = accounts.find(r => r.plant_name === name);
  const build = (patch, detail = {}) => attachPlantDiagnosticAccounts({
    [name]: { name, family: row.family, ...detail },
  }, [{ ...row, ...patch }]);
  assert.throws(() => build({}, { scientificName: 'Mentha spicata' }), /対象・学名/);
  assert.throws(() => build({ text: '' }), /対象・学名/);
  assert.throws(() => build({ url: review.check_url }), /出典が不正/);
  assert.throws(() => build({ url: 'javascript:alert(0)' }), /参照先が不正/);
  assert.throws(() => build({ url: 'https://example.org/flora.pdf', pdf_page: '3' }), /出典が不正/);
  assert.throws(() => build({}), /識別文に不足/);
});
