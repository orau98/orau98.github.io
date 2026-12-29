import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import test from 'node:test';
import Papa from 'papaparse';
import {
  projectEsakiiRaw, beforeButterflyLarvaeRaw, beforeButterflyLarvaeRows, projectShirozuWordingRaw, projectH630PartRaw,
  checkButterflyLarvae, readButterflyLarvaeAudit, verifyButterflyLarvaeLedger,
} from '../scripts/lib/shirozuHara.mjs';
import { convertNormalizedDataToStandardFormat } from '../src/utils/normalizedDataParser.js';
import { getCompactReferenceMeta, getSourceLink } from '../src/utils/sourceLinks.js';
import { getInsectSeasonMonths, getInsectSeasonText, buildInsectDetailNotes } from '../src/utils/insectDetailNotes.js';
import { getPublicHostPlantEvidenceNotes } from '../src/utils/publicHostPlantNotes.js';
import { getPlantRecordRole } from '../src/utils/flowerVisitPlants.js';
import { getFoodWebPlantRole } from '../src/utils/foodWebRelations.js';

const read = file => fs.readFileSync(new URL('../' + file, import.meta.url));
const sha = value => createHash('sha256').update(value).digest('hex');
const parse = bytes => {
  const result = Papa.parse(bytes.toString('utf8'), { header: true, skipEmptyLines: true });
  assert.deepEqual(result.errors, []);
  return result.data;
};
const audit = readButterflyLarvaeAudit();
const items = new Map(audit.items.map(i => [i.item, i]));
const plants = audit.tables.hostplants;
const notes = audit.tables.general_notes;
const taxa = new Map(parse(read('normalized_data/insects.csv')).map(x => [x.insect_id, x]));
const live = {};
const previous = {};
const strict = { strict: true };
for (const table of Object.keys(audit.tables)) {
  const file = 'normalized_data/' + table + '.csv';
  const data = projectH630PartRaw(file, projectShirozuWordingRaw(file, read(file), strict));
  live[table] = parse(data);
  previous[table] = parse(beforeButterflyLarvaeRaw(file, data, strict));
}
const changedTaxa = new Set([...plants.additions, ...notes.additions].map(e => e.approved_content.insect_id));
const subset = rows => rows.filter(r => changedTaxa.has(r.insect_id));
const butterflies = data => new Map(convertNormalizedDataToStandardFormat(
  subset([...taxa.values()]), subset(data.hostplants), subset(data.general_notes),
).butterflies.map(taxon => [taxon.id, taxon]));
const current = butterflies(live);

test('白水・原の書誌とCSVは承認した行だけを再現し、途中状態・別行の変更・欠落を拒否する', () => {
  assert.deepEqual(checkButterflyLarvae(), []);
  for (const [table, plan] of Object.entries(audit.tables)) {
    const file = 'normalized_data/' + table + '.csv';
    const data = projectH630PartRaw(file, projectShirozuWordingRaw(file, read(file), strict));
    assert.deepEqual(read('public/' + table + '.csv'), read(file));
    assert.deepEqual(projectH630PartRaw('public/' + table + '.csv', projectShirozuWordingRaw('public/' + table + '.csv', read('public/' + table + '.csv'), strict)), data);
    assert.equal(sha(data), plan.after_sha256);
    assert.equal(live[table].length, plan.after_count);
    assert.equal(sha(beforeButterflyLarvaeRaw(file, data, strict)), plan.before_sha256);
    assert.deepEqual(beforeButterflyLarvaeRows(live[table], table, strict), previous[table]);
    const changed = live[table].slice();
    changed[0] = { ...changed[0], reference: '改変' };
    assert.throws(() => beforeButterflyLarvaeRows(changed, table, strict));
    assert.throws(() => beforeButterflyLarvaeRows(live[table].slice(1), table, strict));
    assert.throws(() => beforeButterflyLarvaeRaw(file, data.subarray(0, -1), strict));
  }
  const bib = audit.bibliography;
  const bytes = projectEsakiiRaw(bib.file,read(bib.file),strict);
  assert.equal(sha(bytes), bib.after_sha256);
  assert.equal(sha(beforeButterflyLarvaeRaw(bib.file, bytes, strict)), bib.before_sha256);
  assert.throws(() => beforeButterflyLarvaeRaw(bib.file, bytes.toString().replace('shirozu-hara-1962', '1960'), strict));
  const altered = structuredClone(audit);
  altered.tables.hostplants.additions[0].frame += 1;
  assert.throws(() => verifyButterflyLarvaeLedger(altered, taxa));
});

test('両巻の再掲・頭部図だけの種・旧学名・地域群と誤植を区別する', () => {
  assert.equal(audit.items.length, 216 + 27);
  assert.equal(audit.items.filter(r => r.tables.length === 2).length, 215);
  assert.equal(audit.items.filter(r => r.account).length, 196);
  assert.equal(items.get('R22').head_only.plate, 80);
  assert.equal(items.get('R22').head_only.figure, 12);
  assert.ok(items.get('19').tables.every(t => t.printed_number === '9'));
  assert.equal(items.get('213').tables[0].printed_name, 'シロオビヒメカゲ');
  assert.equal(items.get('213').site_taxon.name, 'シロオビヒメヒカゲ');
  assert.deepEqual(audit.items.filter(x => x.decision === 'needs_review').map(x => x.item),
    ['63', '111', '147', '152', '209']);
  for (const entry of audit.items.filter(x => x.decision === 'needs_review')) {
    assert.equal(entry.site_taxon, undefined);
    assert.ok(entry.review.length > 40);
  }
  const ryukyu = items.get('R11');
  assert.equal(ryukyu.original_name, 'Zizeeria knysna');
  assert.match(ryukyu.site_taxon.scientific_name, /^Zizeeria karsandra /);
  assert.equal(ryukyu.decision, 'exclude');
  assert.ok(audit.checks.some(x => x.items.includes('R11') && x.url === 'https://www.biodic.go.jp/reports/4-07/i340.html'));
  for (const name of ['ハリビユ', 'アカザ']) {
    assert.ok(previous.hostplants.some(row => row.insect_id === ryukyu.site_taxon.id &&
      row.plant_name === name && row.reference === '日本産蝶類標準図鑑'));
  }
  for (const [key, oldName, accepted] of [
    ['82', 'Neozephyrus taxila', 'ミドリシジミ'], ['91', 'Favonius cognatus', 'ジョウザンミドリシジミ'],
    ['93', 'Favonius latifasciatus', 'ヒロオビミドリシジミ'], ['129', 'Lycaeides yarigadakeana', 'アサマシジミ'],
  ]) {
    assert.equal(items.get(key).original_name, oldName);
    assert.equal(items.get(key).site_taxon.name, accepted);
  }
  for (const [key, group] of [['R23', 'weismanni'], ['86', 'kirishimaensis']]) {
    assert.ok(items.get(key).account.original_name.endsWith(' ' + group));
    const rows = plants.additions.filter(x => x.item === key);
    assert.equal(rows.length, 2);
    for (const x of rows) {
      assert.equal(x.origin, 'account');
      assert.ok(x.approved_content.notes.includes(group));
      if (key === 'R23') assert.ok(x.approved_content.notes.includes('沖縄本島'));
      else assert.equal(x.approved_content.observation_type, '飼育');
    }
  }
  assert.equal(current.size, 195);
  assert.equal(changedTaxa.size, current.size);
});

test('既出の18件を重ねず、産卵と摂食未確認を食草・訪花・関係図から除く', () => {
  const records = new Map(live.hostplants.map(r => [r.record_id, r]));
  const covered = audit.items.flatMap(item => (item.covered || []).map(c => [item, c]));
  assert.equal(covered.length, 18);
  for (const [item, c] of covered) {
    const existing = records.get(c.existing_id);
    assert.equal(existing.insect_id, item.site_taxon.id);
    assert.equal(existing.plant_name, c.plant);
    if (c.existing_id === 'host-shirouzu-atlas-20261223-080') assert.match(existing.notes, /飼育時にタチツボスミレ/);
    else assert.equal(existing.observation_type, c.condition);
    assert.ok(!plants.additions.some(a => a.item === item.item && a.approved_content.plant_name === c.plant));
  }
  const byID = new Map([...current.values()].flatMap(taxon => taxon.hostPlantsDetailed.map(r => [r.recordId, r])));
  const included = [...plants.additions, ...plants.corrections.filter(c => c.approved_content)];
  const counts = {};
  const pairs = new Set();
  for (const entry of included) {
    const row = entry.approved_content;
    const id = row.record_id;
    const detail = byID.get(id);
    assert.deepEqual(records.get(id), row);
    assert.equal(detail.name, row.plant_name, id);
    assert.equal(detail.family, row.plant_family, id);
    assert.equal(detail.observationType, row.observation_type, id);
    assert.equal(detail.lifeStage, row.life_stage, id);
    assert.equal(detail.plantPart, row.plant_part, id);
    assert.equal(detail.reference, row.reference, id);
    assert.equal(getPublicHostPlantEvidenceNotes([detail]).join(' / '), row.notes, id);
    const role = ['産卵植物', '摂食未確認'].includes(row.observation_type) ? 'collection' : 'host';
    assert.equal(getPlantRecordRole(detail), role, id);
    assert.equal(getFoodWebPlantRole(detail, detail.name), role === 'host' ? 'host' : null, id);
    counts[row.observation_type] = (counts[row.observation_type] || 0) + 1;
    const key = [row.insect_id, row.plant_name, row.observation_type].join('|');
    // コナラは旧著の給餌例と、後著の発見・全期飼育の説明を別々に保持。
    if (pairs.has(key)) {
      assert.equal(key, 'species-20245|コナラ|飼育');
      assert.equal(id, 'hostplant-005387');
      assert.match(row.notes, /発見.*全幼虫期/);
      const other = records.get('host-shirozu-hara-j090-01');
      assert.match(other.reference, /第2巻 pp. 92–93/);
      assert.notEqual(other.reference, row.reference);
    }
    pairs.add(key);
    if (!entry.before) {
      const meta = getCompactReferenceMeta(row.reference);
      assert.equal(meta.location, (entry.printed_page.includes('–') ? 'pp. ' : 'p. ') + entry.printed_page, id);
      if (entry.source === 'guide2006') assert.equal(meta.publication, '日本産蝶類標準図鑑');
      else {
        const source = audit.sources[entry.volume - 1];
        assert.equal(meta.publication, source.title);
        assert.equal(meta.link, source.catalog);
      }
    }
  }
  assert.deepEqual(counts, { 文献: 171, 飼育: 62, '野外（国内）': 3, 産卵植物: 14, 摂食未確認: 78 });
  assert.equal(plants.additions.filter(x => x.source === 'guide2006').length, 18);
  const withdrawn = plants.corrections.filter(c => c.decision === 'withdraw');
  assert.equal(withdrawn.length, 69);
  for (const change of withdrawn) {
    assert.deepEqual(previous.hostplants[change.index - 1], change.before);
    assert.ok(!records.has(change.before.record_id) && !byID.has(change.before.record_id));
  }
  assert.ok(!records.has('hostplant-006238'));
  assert.equal(records.get('hostplant-005875').observation_type, '摂食未確認');
  assert.ok(!current.get(items.get('168').site_taxon.id).hostPlants.includes('オトコエシ'));
});

test('出現期の記述は冊子頁に戻せる。産卵月と飼育月は一覧に加えない', () => {
  const original = butterflies(previous);
  const months = new Map([
    ['15', [6, 8]], ['16', [6, 8]], ['21', [3, 11]], ['47', [5, 11]], ['54', [9, 10]],
    ['91', [7, 10]], ['104', [5, 11]], ['117', [5, 10]], ['127', [6, 10]], ['134', [1, 12]],
    ['151', [6, 11]], ['161', [4, 9]], ['164', [6, 8]], ['176', [5, 6]], ['181', [5, 11]],
    ['195', [6, 9]], ['197', [7, 8]], ['202', [6, 8]],
  ]);
  const seasons = new Map();
  assert.equal(notes.additions.length, 215);
  for (const x of notes.additions) {
    const r = x.approved_content;
    const source = audit.sources[x.volume - 1];
    const target = current.get(r.insect_id);
    const value = target.generalNotes.find(v => v.recordId === r.record_id);
    assert.equal(value.content, r.content, r.record_id);
    assert.equal(value.page, x.printed_page);
    assert.equal(value.year, String(source.year));
    assert.equal(getSourceLink(value.reference), source.catalog);
    if (r.note_type === '出現時期') {
      const [start, end] = months.get(x.item);
      const wanted = Array.from({ length: end - start + 1 }, (_, i) => i + start);
      assert.deepEqual(getInsectSeasonMonths(original.get(r.insect_id)), []);
      assert.ok(buildInsectDetailNotes(target).seasonRecords.some(z => z.sources.join('').includes(source.title)), x.item);
      seasons.set(r.insect_id, wanted);
    }
  }
  assert.equal(seasons.size, months.size);
  for (const [id, target] of current) {
    const expected = seasons.get(id) ?? getInsectSeasonMonths(original.get(id));
    assert.deepEqual(getInsectSeasonMonths(target), expected, target.name);
    const lite = { _detail: false, type: 'butterfly', emergenceTime: getInsectSeasonText(target) };
    assert.deepEqual(getInsectSeasonMonths(lite), expected, target.name);
  }
});

test('食草の有無は種と植物だけでなく出典別に判定し、他の記録を上書きしない', () => {
  const edits = plants.corrections.filter(x => x.evidence);
  assert.equal(edits.length, 126);
  assert.equal(new Set(edits.map(x => x.item)).size, 41);
  assert.equal(plants.additions.length, 245);
  const rows = new Map(live.hostplants.map(r => [r.record_id, r]));
  for (const e of edits) {
    const id = e.before.record_id;
    const after = rows.get(id);
    assert.deepEqual(after, e.approved_content);
    assert.deepEqual(e.before, previous.hostplants[e.index - 1]);
    if (after) assert.ok(after.notes.endsWith('（白水2006 p.' + e.printed_page + '）'));
  }
  for (const [item, name, id] of [
    ['79', 'ウラジロガシ', 'host-ndl-literature-20261125-028'],
    ['166', 'イブキシモツケ', 'host-journal-hoshimi-20344-01'],
    ['208', 'ヒカゲスゲ', 'host-shirozu-hara-j208-04'],
    ['208', 'カサスゲ', 'host-shirozu-hara-j208-03'],
    ['19', 'チガヤ', 'host-shirozu-hara-j019-05'],
    ['206', 'カリヤスモドキ', 'host-shirozu-hara-j206-08'],
    ['206', 'ススキ', 'host-shirozu-hara-j206-11'],
  ]) {
    const taxon = current.get(items.get(item).site_taxon.id);
    const group = taxon.hostPlantsDetailed.filter(h => h.name === name);
    assert.ok(group.some(h => h.recordId === id && getPlantRecordRole(h) === 'host'));
    assert.ok(group.some(h => h.observationType === '摂食未確認' && getPlantRecordRole(h) === 'collection'));
    assert.equal(taxon.hostPlants.filter(v => v.split('（')[0] === name).length, 1);
  }
  for (const [key, plant] of [
    ['194', 'カヤ'], ['16', 'カヤ'], ['214', 'カヤ'], ['194', 'ササガヤ'], ['R2', 'カンショ'],
    ['162', 'トビカズラ'], ['195', 'カモジグサ'], ['166', 'シバザクラ'], ['R10', 'アカギ'],
    ['203', 'チマキザサ'], ['204', 'ミヤコザサ'], ['205', 'アズマザサ'],
  ]) {
    const taxon = current.get(items.get(key).site_taxon.id);
    assert.ok(!taxon.hostPlants.some(v => v.split('（')[0] === plant), key + plant);
  }
  assert.equal(rows.get('hostplant-005730').plant_part, '花穂');
  assert.match(rows.get('hostplant-005196').notes, /国外.*サハリン/);
  assert.equal(rows.get('hostplant-005205').life_stage, '卵');
  assert.equal(rows.get('hostplant-005366').observation_type, '飼育');
  const broken = structuredClone(audit);
  broken.tables.hostplants.corrections.find(x => x.evidence).pdf_page += 1;
  assert.throws(() => verifyButterflyLarvaeLedger(broken, taxa));
});

test('旧和名のヒロハシラシマメダケはコチャバネセセリのキボウシノ1件に限定する', () => {
  const row = items.get('12');
  const entries = live.hostplants.filter(v => v.plant_name === 'キボウシノ' && v.insect_id === row.site_taxon.id);
  assert.equal(entries.length, 1);
  const [entry] = entries;
  assert.equal(entry.reference, '原色日本蝶類幼虫大図鑑 第2巻 p. 64');
  assert.equal(entry.observation_type, '文献');
  assert.match(entry.notes, /ヒロハシラシマメダケ/);
  const hostNames = current.get(row.site_taxon.id).hostPlants.map(v => v.split('（')[0]);
  for (const name of ['キボウシノ', 'ゴキダケ', 'メダケ', 'アズマネザサ']) {
    assert.equal(hostNames.filter(n => n === name).length, 1);
  }
  assert.ok(!hostNames.includes('ヒロハシラシマメダケ'));
  const plant = audit.plant_accounts.find(p => p.account.plant_name === 'キボウシノ');
  assert.equal(plant.account.scientific_name, 'Pleioblastus kodzumae');
  assert.match(plant.account.text, /メダケ/);
});

test('イワテハタザオの記録はイワハタザオと区別し、隣の蝶に渡さない', () => {
  const cabbage = current.get(items.get('61').site_taxon.id);
  const green = current.get(items.get('62').site_taxon.id);
  const row = cabbage.hostPlantsDetailed.find(v => v.recordId === 'host-shirozu-hara-j061-10');
  assert.equal(row.reference, '原色日本蝶類幼虫大図鑑 第1巻 p. 25');
  assert.equal(row.name, 'イワテハタザオ');
  assert.equal(row.family, 'アブラナ科');
  assert.equal(row.observationType, '文献');
  assert.ok(!cabbage.hostPlantsDetailed.some(v => ['フジハタザオ', 'イワハタザオ'].includes(v.name)));
  assert.ok(green.hostPlantsDetailed.some(v => v.name === 'イワハタザオ'));
  assert.ok(!green.hostPlantsDetailed.some(v => v.name === row.name));
  const plant = audit.plant_accounts.find(p => p.account.plant_name === row.name);
  assert.equal(plant.account.scientific_name, 'Arabis serrata var. japonica f. fauriei');
  assert.match(plant.account.text, /花柱/);
});
