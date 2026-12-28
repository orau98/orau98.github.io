import {projectPendingEightFile} from '../scripts/lib/pendingEightHistory.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import Papa from 'papaparse';
import {
  journalPlan, journalSnapshot, readJournalAudit, projectJournalPriorRaw, projectJournalPriorRows,
  projectJournalPriorBib, projectJournalPriorBibEntry,
} from '../scripts/lib/journalSourceHistory.mjs';
import { projectJournalFieldRolePriorRaw } from '../scripts/lib/journalFieldRoleHistory.mjs';
import { projectJournalSuccessorPriorRaw } from '../scripts/lib/journalSourceSuccessorHistory.mjs';
import { buildInsectCitationEntries, buildPlantCitationEntries } from '../scripts/lib/meta/ja/citations.mjs';
import { getBibliographyEntry } from '../src/utils/bibliography.js';
import { getSourceLink, getReferenceMeta } from '../src/utils/sourceLinks.js';
import { buildInsectDetailNotes, getInsectSeasonMonths } from '../src/utils/insectDetailNotes.js';
import { normalizeHostRecord } from '../src/utils/hostRecord.js';
import { getPlantRecordRole } from '../src/utils/flowerVisitPlants.js';
import { getObservationTypeCategory } from '../src/utils/observationType.js';
import { getPlantSourceDetails, getPlantSourceObservations, getPlantSources } from '../src/utils/hostPlantUsage.js';
import { getFoodWebPlantRole } from '../src/utils/foodWebRelations.js';
import { getHostPlantNoteCleanup, getPublicHostPlantEvidenceNotes } from '../src/utils/publicHostPlantNotes.js';

const read = f => {
  const bytes = projectPendingEightFile(f,fs.readFileSync(new URL('../' + f, import.meta.url)),f.endsWith('/insects.csv')?'baseline':'atlas-journal10-current-rebase');
  const table = /^(?:normalized_data|public)\/(hostplants|general_notes)\.csv$/.exec(f);
  return table ? projectJournalSuccessorPriorRaw(projectJournalFieldRolePriorRaw(bytes, table[1]), table[1]) : bytes;
};
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const parse = bytes => {
  const result = Papa.parse(bytes.toString('utf8'), { header: true, skipEmptyLines: true });
  assert.deepEqual(result.errors, []);
  return result.data;
};
const reviewFile = 'data/source_audits/journal-observation-review-2026-12-27.json';
const review = JSON.parse(read(reviewFile));
const audit = readJournalAudit();
const sources = new Map(audit.sources.map(s => [s.entry.key, s]));
const insects = new Map(parse(read('normalized_data/insects.csv')).map(r => [r.insect_id, r]));
const additions = [...audit.tables.hostplants.rows, ...audit.tables.general_notes.rows];

test('verified journal changes replay from the exact predecessor and reject partial or edited data', t => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'journal-replay-'));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const put = (file, bytes) => {
    const target = path.join(temp, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, bytes);
  };
  const ledger = 'data/source_audits/journal-source-additions-2026-12-27.json';
  put(ledger, read(ledger));
  put(reviewFile, read(reviewFile));
  for (const [table, meta] of Object.entries(audit.tables)) {
    const file = 'normalized_data/' + table + '.csv';
    const live = read(file);
    assert.deepEqual(read('public/' + table + '.csv'), live);
    const raw = journalSnapshot(live, table, audit);
    assert.equal(sha(raw), meta.after_sha256);
    const prior = projectJournalPriorRaw(raw, table, { strict: true });
    assert.equal(sha(prior), meta.before_sha256);
    put(file, prior);
    const rows = parse(raw), old = parse(prior);
    assert.equal(rows.length, meta.after_count);
    assert.equal(old.length, meta.before_count);
    assert.deepEqual(projectJournalPriorRows(rows, table, { strict: true }), old);
    assert.throws(() => projectJournalPriorRaw(Buffer.concat([raw, Buffer.from('\n')]), table, { strict: true }));
    assert.throws(() => projectJournalPriorRows(rows.slice(1), table, { strict: true }));
    assert.throws(() => projectJournalPriorRows([{ ...rows[0], notes: '改変' }, ...rows.slice(1)], table, { strict: true }));
    const byId = new Map(rows.map(r => [r[meta.id_key], r]));
    assert.equal(byId.size, rows.length);
    for (const action of meta.rows) {
      assert.equal(action.decision, 'include');
      assert.deepEqual(byId.get(action.id), action.after);
      if (table === 'insects') {
        assert.deepEqual(action.after, { ...action.before, notes: action.before.notes.replace(/食草・生態情報は未入力。$/, '') });
        assert.ok(additions.some(r => r.id === action.evidence_id && r.insect_id === action.id));
      } else assert.equal(action.before, null);
    }
    if (table !== 'insects') assert.deepEqual(rows, [...old, ...meta.rows.map(r => r.after)]);
  }
  const bib = audit.bibliography;
  const current = read(bib.file);
  assert.equal(sha(current), bib.after_sha256);
  const prior = projectJournalPriorBib(bib.file, current, { strict: true });
  assert.equal(sha(prior), bib.before_sha256);
  put(bib.file, prior);
  for (const { file, before, after } of journalPlan(temp, {target:'PR339'})) {
    assert.notEqual(sha(before), sha(after));
    const table = path.basename(file, '.csv');
    assert.equal(sha(after), sha(journalSnapshot(read(file), table, audit)));
  }
  for (const { before, after } of journalPlan()) assert.deepEqual(before, after);
  // The originally published #338 table must be a valid second starting point.
  const table = audit.tables.hostplants;
  const file = 'normalized_data/hostplants.csv';
  const before = projectJournalPriorRaw(read(file), 'hostplants', { strict: true });
  const published = Buffer.concat([before, Buffer.from(table.published.rows.map(row =>
    Papa.unparse([Object.values(row.after)]) + '\r\n').join(''))]);
  assert.equal(sha(published), review.before_sha256);
  assert.deepEqual(projectJournalPriorRaw(published, 'hostplants', { strict: true }), before);
  assert.deepEqual(projectJournalPriorRows(parse(published), 'hostplants', { strict: true }), parse(before));
  put(file, published);
  assert.deepEqual(journalPlan(temp, {target:'PR339'}).find(c => c.file === file).after, read(file));
  assert.deepEqual(journalSnapshot(read(file), 'hostplants', audit), read(file));
  const partial = published.toString().replace('島根県の三瓶山で成虫が', '別の場所で成虫が');
  assert.notEqual(sha(partial), sha(published));
  put(file, partial);
  assert.throws(() => journalPlan(temp, {target:'PR339'}), /Unexpected journal input/);
  put(file, published);
  put(reviewFile, Buffer.concat([read(reviewFile), Buffer.from(' ')]));
  assert.throws(() => journalPlan(temp, {target:'PR339'}), /observation review digest/);
  put(reviewFile, read(reviewFile));
  put(bib.file, Buffer.concat([prior, Buffer.from('\n')]));
  assert.throws(() => journalPlan(temp, {target:'PR339'}), /Unexpected journal input/);
  put(ledger, Buffer.concat([read(ledger), Buffer.from(' ')]));
  assert.throws(() => journalPlan(temp, {target:'PR339'}), /audit digest/);
});

test('article metadata and page links resolve without changing previous Kato & Imada citations', () => {
  assert.equal(sources.size, audit.sources.length);
  const keys = new Set(additions.map(a => a.source_key));
  for (const [key, s] of sources) {
    assert.match(s.pdf_sha256, /^[a-f0-9]{64}$/);
    assert.match(s.pdf_url, /^https:\/\//);
    assert.ok(s.review && s.index_url);
    assert.equal(keys.has(key), s.mode !== 'context', key);
    const current = getBibliographyEntry(key);
    if (s.mode === 'context') {
      assert.ok(!current);
      continue;
    }
    assert.deepEqual(current, s.entry, key);
    if (s.mode === 'extend') {
      assert.deepEqual(projectJournalPriorBibEntry(current), s.prior_entry);
      const { pageLinks, ...rest } = current;
      assert.deepEqual({ ...rest, pageLinks: s.prior_entry.pageLinks }, s.prior_entry);
      for (const [label, url] of Object.entries(s.prior_entry.pageLinks)) assert.equal(pageLinks[label], url);
    }
    for (const [label, url] of Object.entries(current.pageLinks)) assert.equal(getSourceLink(key + ' ' + label), url);
  }
});

test('all journal records have exact source pages and the correct feeding, flower or ecology role', () => {
  for (const r of [...additions, ...audit.excluded]) {
    const s = sources.get(r.source_key);
    assert.ok(s && r.reason && r.verified_on);
    const insect = insects.get(r.insect_id);
    assert.equal(insect.japanese_name, r.japanese_name);
    assert.equal(insect.scientific_name, r.scientific_name);
    const bounds = s.entry.pages.split(/[-–]/).map(Number);
    const range = r.printed_page.split('–').map(Number);
    assert.ok(range[0] >= bounds[0] && range.at(-1) <= bounds.at(-1));
    assert.equal(r.pdf_pages.length, range.at(-1) - range[0] + 1);
    assert.ok(r.pdf_pages.every(p => Number.isInteger(p) && p >= s.article_pdf_first_page));
  }
  for (const r of audit.excluded) {
    assert.ok(['needs_review', 'exclude'].includes(r.decision));
    assert.ok(!r.after && !r.approved_text && r.item);
  }
  for (const r of additions) {
    const s = sources.get(r.source_key);
    const row = r.after;
    assert.equal(row.insect_id, r.insect_id);
    assert.ok(!insects.get(r.insect_id).notes.includes('食草・生態情報は未入力'));
    const host = !!row.plant_name;
    const label = (host && r.printed_page.includes('–') ? 'pp. ' : 'p. ') + r.printed_page;
    const citation = r.source_key + ' ' + label;
    const url = s.pdf_url + '#page=' + r.pdf_pages[0];
    assert.equal(getReferenceMeta(citation).key, citation);
    assert.equal(getSourceLink(citation), url, r.id);
    if (host) {
      assert.equal(row.reference, citation);
      assert.ok(row.plant_family && row.observation_type);
      assert.equal(row.notes, r.approved_text);
      assert.equal(getHostPlantNoteCleanup(row.notes).note, row.notes);
      const normalized = normalizeHostRecord(row);
      assert.deepEqual(getPublicHostPlantEvidenceNotes([normalized]),
        r.approved_text.split(' / '), 'Missing evidence in expanded plant source: ' + r.id);
      const role = r.id === 'host-journal-sanbe-20304-02' ? 'flower' : 'host';
      assert.equal(getPlantRecordRole(row), role, r.id);
      assert.equal(getPlantRecordRole(normalized), role, r.id);
      assert.equal(getFoodWebPlantRole(row), role, r.id);
      assert.equal(getFoodWebPlantRole(normalized), role, r.id);
    } else {
      assert.equal(row.content, r.approved_text);
      assert.equal(row.note_type, '生態情報');
      assert.equal(row.year, s.entry.year);
      const insect = { generalNotes: [{ ...row, type: row.note_type }] };
      assert.deepEqual(getInsectSeasonMonths(insect), [], r.id);
      assert.deepEqual(buildInsectDetailNotes(insect).ecologyNotes, [{ content: row.content, sources: [citation] }], r.id);
    }
  }
});

test('27件だけを原報の観察条件と照合し、既存の利用区分と出典を保つ', () => {
  const table = audit.tables.hostplants;
  const reviewed = new Map(review.rows.map(row => [row.id, row]));
  const original = table.published.rows;
  assert.equal(original.length, table.rows.length);
  assert.equal(reviewed.size, 27);
  assert.equal(new Set(review.rows.map(r => r.source_key)).size, 6);
  assert.equal(new Set(review.rows.map(r => r.insect_id)).size, 21);
  const count = { field: 0, reared: 0, unknown: 0 };
  for (const [i, record] of table.rows.entries()) {
    const start = original[i];
    const entry = reviewed.get(record.id);
    if (!entry) {
      assert.deepEqual(record, start);
      continue;
    }
    assert.equal(getObservationTypeCategory(start.after.observation_type), 'unknown');
    assert.deepEqual(record.after, {
      ...start.after, observation_type: entry.after, notes: entry.approved_text,
    });
    assert.equal(getPlantRecordRole(record.after), getPlantRecordRole(start.after), record.id);
    assert.notDeepEqual(record.after, start.after);
    if (entry.additional_printed_page) {
      assert.equal(entry.pdf_pages.at(-1), Number(entry.additional_printed_page) - 172);
    }
    count[getObservationTypeCategory(entry.after)]++;
  }
  assert.deepEqual(count, { field: 9, reared: 0, unknown: 18 });
  const held = review.rows.filter(r => r.id.startsWith('host-journal-oshima-'));
  assert.equal(held.length, 14);
  assert.ok(held.every(r => r.after === '文献' && r.approved_text.includes('確認方法')));
  const domestic = review.rows.filter(r => r.after === '文献（国内・明記）');
  assert.deepEqual(domestic.map(r => r.plant_name), ['シソ', 'チョロギ', 'カキドオシ', 'イヌシデ']);
  assert.deepEqual(review.rows.filter(r => r.after === '野外（国内）').map(r => r.plant_name),
    ['ベニバナイチヤクソウ', 'ハリギリ', 'カノコソウ', 'オカトラノオ', 'イブキシモツケ',
      'イワガサ', 'コデマリ', 'ユキヤナギ', 'シロネ']);
});

test('屋代島の植栽ユキヤナギと室内飼育を同一ページ内でも分離する', () => {
  const records = parse(read('normalized_data/hostplants.csv'))
    .filter(r => r.insect_id === 'species-20344' && r.plant_name === 'ユキヤナギ')
    .map(r => normalizeHostRecord(r));
  const details = getPlantSourceDetails(getPlantSources(records));
  const article = details.filter(r => r.link === sources.get('ito-2006-neptis-pryeri').pdf_url + '#page=7');
  assert.equal(article.length, 1);
  assert.equal(article[0].records.length, 2);
  const groups = getPlantSourceObservations(article[0]);
  assert.deepEqual(groups.map(group => group.key), ['field:domestic', 'reared:domestic']);
  assert.deepEqual(groups.map(group => group.notes), article[0].records.map(record => [record.notes]));
  assert.match(groups[0].notes[0], /屋代島.*植栽/);
  assert.match(groups[1].notes[0], /室内.*第2化/);
  assert.doesNotMatch(groups[1].notes[0], /屋代島/);
});

test('misleading titles, evidence limited to traces, and unresolved plant names do not create host links', () => {
  const hosts = audit.tables.hostplants.rows.map(r => r.after);
  const has = (id, name) => hosts.some(r => r.insect_id === 'species-' + id && r.plant_name === name);
  assert.ok(has('H743', 'エゾシロネ'));
  assert.ok(!has('H661', 'エゾシロネ') && !has('H453', 'ハリギリ'));
  assert.ok(!has('H188', 'コンロンソウ') && !has('H188', 'ヒロハコンロンソウ') && !has('H160', 'カタバミ'));
  assert.ok(!has('22027', 'カラマツ'));
  assert.ok(has('23069', 'ニガキ') && !has('22982', 'ニガキ') && !has('22978', 'ニガキ'));
  assert.ok(has('10047', 'シイ類') && !has('10047', 'ツブラジイ'));
  assert.ok(!has('H161', 'マメヅタ') && !has('H079', 'ホシダ'));
  assert.ok(!has('H660', 'キャベツ') && !has('H660', 'ダイコン'));
  assert.ok(!has('20231', 'アラカシ') && !has('H389', 'ミクリ'));
  assert.ok(!has('10011', 'シマシャリンバイ'));
  assert.ok(audit.tables.general_notes.rows.some(r => r.insect_id === 'species-10011'
    && r.after.content.includes('Rhaphiolepis indica var. integerrima')));
  assert.ok(!has('H633', 'オオバヤナギ'));
  assert.ok(audit.excluded.some(r => r.insect_id === 'species-H633'
    && r.reason.includes('Salix cardiophylla var. urbaniana')));
  assert.ok(has('H079', 'オオイワヒトデ') && has('H080', 'オオイワヒトデ'));
});

test('the independently added Kitazawa and Matsumoto specimens are never counted twice', () => {
  const notes = parse(read('normalized_data/general_notes.csv'));
  const related = notes.filter(r => r.insect_id === 'species-H633' && /北沢峠|Salix cardiophylla/.test(r.content));
  assert.deepEqual(related.map(r => r.record_id), ['note-katoimada2025-H633-salix-cardiophylla']);
  assert.match(related[0].content, /2016-07-30.*北沢峠.*2020-10-24.*2021-03-22/);
  assert.ok(!additions.some(r => r.insect_id === 'species-H633'));
});

test('column and page breaks do not transfer a feeding record to the preceding species', () => {
  const hosts = audit.tables.hostplants.rows;
  const from = key => hosts.filter(r => r.source_key === key);
  const asahi = from('inada-fukutomi-2008-habroloma');
  assert.deepEqual(asahi.map(r => [r.insect_id, r.after.plant_name, r.pdf_pages]), [
    ['species-10163', 'ホウロクイチゴ', [35]],
    ['species-10163', 'タイワンウラジロイチゴ', [35, 36]],
  ]);
  assert.ok(asahi.every(r => r.after.life_stage === '成虫' && r.after.plant_part === '葉'));
  assert.deepEqual(from('watanabe-2008-okayama-chrysomelidae'), []);
  const izu = from('komiya-1969-izu-oshima-chrysomelidae');
  assert.equal(izu.length, 14);
  assert.ok(izu.every(r => r.after.observation_type === '文献' && !r.after.life_stage && !r.after.plant_part));
  const plants = Object.fromEntries(izu.map(r => [r.insect_id, r.after.plant_name]));
  assert.equal(plants['species-H026'], 'オオバヤシャブシ');
  assert.equal(plants['species-H028'], 'アカメガシワ');
  const [nectary] = from('makihara-2003-mallotus-nectaries');
  assert.equal(nectary.after.plant_part, '葉');
  assert.equal(getPlantRecordRole(normalizeHostRecord(nectary.after)), 'host');
  assert.deepEqual(from('kimoto-2005-endelus-abukuma'), []);
  const fern = audit.tables.general_notes.rows.find(r => r.source_key === 'kimoto-2005-endelus-abukuma');
  assert.deepEqual(fern.pdf_pages, [12]);
  assert.match(fern.approved_text, /着生したノキシノブ/);
  assert.doesNotMatch(fern.approved_text, /ヒメノキシノブ/);
  assert.deepEqual(from('tsuyuki-oda-1977-eurypoda'), []);
  assert.deepEqual(from('iwata-1992-boso-leptura'), []);
  assert.ok(audit.tables.general_notes.rows.some(r => r.insect_id === '8' && r.after.content.includes('産卵')));
});

test('the Minna Island record separates field feeding from rearing and follows the split article', () => {
  const key = 'kohama-sunagawa-2019-lema-minna';
  const { entry, pdf_url, continuation } = sources.get(key);
  assert.equal(entry.pages, '71–73');
  assert.deepEqual(entry.authors, ['小浜継雄', '砂川博秋']);
  assert.equal(continuation.printed_page, '73');
  assert.match(continuation.pdf_sha256, /^[a-f0-9]{64}$/);
  assert.notEqual(continuation.pdf_url, pdf_url);
  assert.equal(getSourceLink(key + ' p. 73'), continuation.pdf_url + '#page=1');
  const rows = additions.filter(r => r.source_key === key);
  assert.equal(rows.length, 2);
  for (const row of rows) {
    assert.equal(row.insect_id, 'species-H708');
    assert.deepEqual(row.pdf_pages, [1, 2]);
  }
  const plant = rows.find(r => r.after.plant_name).after;
  assert.deepEqual([plant.plant_name, plant.observation_type, plant.life_stage, plant.plant_part],
    ['マルバハダカホオズキ', '野外（国内）', '幼虫', '葉']);
  assert.match(rows.find(r => r.after.content).after.content, /17日までに4頭.*2頭が羽化し、2頭は羽化に失敗/);
});

test('a capture plant in the original article is not upgraded to a host by a later table', () => {
  const keys = new Set([
    'suzuki-et-al-2015-cryptocephalus-shizuoka',
    'suzuki-minami-2018-cryptocephalus-addendum',
  ]);
  assert.ok(!audit.tables.hostplants.rows.some(r => keys.has(r.source_key)));
  const notes = audit.tables.general_notes.rows.filter(r => keys.has(r.source_key));
  assert.deepEqual(notes.map(r => [r.insect_id, r.pdf_pages]), [
    ['species-H964', [3]],
    ['species-H595', [3, 4]],
    ['species-H595', [1, 2]],
  ]);
  assert.match(notes[0].approved_text, /一部はイタチハギ.*確認していない/);
  assert.match(notes[1].approved_text, /マメザクラの葉に静止.*摂食は確認されていない/);
  assert.match(notes[2].approved_text, /カラマツ林.*放牧場/);
  const held = audit.excluded.filter(r => keys.has(r.source_key) && r.decision === 'needs_review');
  for (const name of ['カラマツ', 'イタチハギ']) assert.ok(held.some(r => r.item.includes(name)));
});

test('literal evidence locations survive missing issue pages and dates withheld at source', () => {
  const find = id => additions.find(a => a.id === id);
  const one = find('host-journal-amami-22073-01');
  assert.deepEqual([one.printed_page, one.pdf_pages], ['12', [10]]);
  assert.deepEqual(find('host-journal-amami-22631-02').pdf_pages, [10, 11]);
  assert.deepEqual(find('host-journal-amami-22847-06').pdf_pages, [11]);
  assert.equal(sources.get(find('host-journal-yahiko-22798-01').source_key).entry.year, '1971');
  assert.doesNotMatch(find('host-journal-kurima-21907-01').approved_text, /7月|8月|27日/);
  assert.doesNotMatch(find('host-journal-kurima-22606-01').approved_text, /222|224/);
  assert.ok(!additions.some(a => a.insect_id === 'species-20262'));
  const food = find('host-journal-sanbe-20304-01').after;
  const nectar = find('host-journal-sanbe-20304-02').after;
  assert.deepEqual([food.plant_name, food.life_stage, food.observation_type], ['カノコソウ', '幼虫', '野外（国内）']);
  assert.deepEqual([nectar.plant_name, nectar.life_stage, nectar.observation_type], ['オカトラノオ', '成虫', '野外（国内）']);
  const fed = audit.tables.hostplants.rows.filter(a => a.insect_id === 'species-0339').map(a => a.after);
  assert.deepEqual(fed.map(r => [r.plant_name, r.observation_type]), [['ナラガシワ', '飼育（国内）'], ['アベマキ', '飼育（国内）']]);
});

test('static citations show verified titles and link to the original PDF page, including ecology notes', () => {
  for (const r of additions) {
    const row = r.after;
    const source = sources.get(r.source_key);
    const host = !!row.plant_name;
    const insect = host ? { hostPlantsDetailed: [normalizeHostRecord(row)] } : { generalNotes: [row] };
    const entries = buildInsectCitationEntries(insect);
    assert.equal(entries.length, 1, r.id);
    const [item] = entries;
    assert.ok(item.plain.includes(source.entry.title), r.id);
    assert.ok(!item.plain.includes(r.source_key), r.id);
    const href = 'href="' + source.pdf_url + '#page=' + r.pdf_pages[0] + '"';
    assert.ok(item.html.includes(href) && item.shortHtml.includes(href), r.id);
    if (host) {
      assert.deepEqual(buildPlantCitationEntries([insect], row.plant_name), entries, r.id);
    }
  }
  const all = additions.filter(r => r.insect_id === 'species-0339');
  const grouped = buildInsectCitationEntries({
    hostPlantsDetailed: all.filter(r => r.after.plant_name).map(r => normalizeHostRecord(r.after)),
    generalNotes: all.filter(r => r.after.note_type).map(r => r.after),
  });
  assert.equal(grouped.length, 1);
  assert.match(grouped[0].html, /23–24頁/);
  assert.match(grouped[0].html, /23–25頁/);
  const unknown = 'unknown-article p. 78';
  const [fallback] = buildInsectCitationEntries({ generalNotes: [{ reference: unknown, page: '8' }] });
  assert.equal(fallback.plain, unknown);
  const source = 'miyake-2021-acanthopsyche-rearing';
  const [base] = buildInsectCitationEntries({ generalNotes: [{ reference: source, page: '975' }] });
  assert.ok(base.html.includes(getBibliographyEntry(source).url));
  assert.ok(!base.plain.includes('975'));
});
