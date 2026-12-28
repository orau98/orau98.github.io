import { readI4Audit, projectI4PriorRows } from '../scripts/lib/i4History.mjs';
import { projectNext33PriorRows } from '../scripts/lib/next33History.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Papa from 'papaparse';
import { projectFuture8PriorRaw, projectFuture8PriorBib } from './helpers/twenty-fifth-source-additions-successor.mjs';
import { audit, beforeAdultEcologyRaw, beforeAdultEcologyDisplay, beforeEcologyBibliography } from './helpers/adult-ecology-history.mjs';
import { renderAdultEcology } from '../scripts/apply-adult-ecology-review.mjs';
import { verifyAdultEcologyRows, verifyAdultEcologyHosts, verifyAdultEcologyTaxa } from '../scripts/lib/adultEcologyHistory.mjs';
import { projectInsectNotes } from '../src/utils/insectNoteRevisions.js';
import { getSourceLink } from '../src/utils/sourceLinks.js';
import { getPlantRecordRole } from '../src/utils/flowerVisitPlants.js';
import { getFoodWebPlantRole } from '../src/utils/foodWebRelations.js';
import { normalizeHostRecord } from '../src/utils/hostRecord.js';
import {
  buildInsectDetailNotes, getInsectSeasonMonths, getInsectSeasonText, parseInsectDetailSeason, splitEcologyOccurrence,
} from '../src/utils/insectDetailNotes.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const raw = {
  insects: read('normalized_data/insects.csv'),
  general_notes: read('normalized_data/general_notes.csv'),
  hostplants: read('normalized_data/hostplants.csv'),
  display: read('normalized_data/general_note_display_revisions.json'),
};
function rows(text) {
  const parsed = Papa.parse(text, { header: true, skipEmptyLines: true });
  assert.deepEqual(parsed.errors, []);
  return parsed.data;
}
const taxa = rows(raw.insects);
const notes = rows(raw.general_notes);
const hosts = rows(raw.hostplants);
const projected = projectInsectNotes(notes);
const groups = Map.groupBy(projected, row => row.insect_id);
const insect = id => ({ generalNotes: groups.get('species-' + id).map(row => ({ ...row, type: row.note_type })) });
const season = id => getInsectSeasonText(insect(id));
const ecology = id => buildInsectDetailNotes(insect(id)).ecologyNotes.map(row => row.content).join('\n');
const months = id => getInsectSeasonMonths(insect(id));
const calendar = id => parseInsectDetailSeason([season(id)]);
const year = Array.from({ length: 12 }, (_, i) => i + 1);

test('原典確認前の版から4ファイルをバイト単位で再現し、混成版は拒否する', () => {
  const current = raw;
  const reviewed = Object.fromEntries(Object.entries(current).map(([table, value]) => [table, projectFuture8PriorRaw(value, table)]));
  const original = {
    insects: beforeAdultEcologyRaw(reviewed.insects, 'insects'),
    general_notes: beforeAdultEcologyRaw(reviewed.general_notes, 'general_notes'),
    hostplants: beforeAdultEcologyRaw(reviewed.hostplants, 'hostplants'),
    display: JSON.stringify(beforeAdultEcologyDisplay(reviewed.display), null, 2) + '\n',
  };
  assert.deepEqual(renderAdultEcology(original), reviewed);
  assert.equal(renderAdultEcology(reviewed), reviewed);
  for (const key of Object.keys(reviewed)) {
    assert.throws(() => renderAdultEcology({ ...reviewed, [key]: original[key] }), /unknown review inputs/);
    assert.throws(() => renderAdultEcology({ ...original, [key]: original[key] + ' ' }), /unknown review inputs/);
  }
  assert.equal(read('public/insects.csv'), raw.insects);
  assert.equal(read('public/general_notes.csv'), raw.general_notes);
  assert.equal(read('public/hostplants.csv'), raw.hostplants);
});

test('原本ページ、採否、旧行の撤去、公開時の補正値を照合する', () => {
  verifyAdultEcologyTaxa(root, taxa);
  verifyAdultEcologyRows(root, notes);
  verifyAdultEcologyHosts(root, hosts);
  const historicalProjected = projectInsectNotes(projectNext33PriorRows(notes, 'general_notes', { strict: true }));
  const byId = new Map(historicalProjected.map(row => [row.record_id, row]));
  assert.equal(byId.size, historicalProjected.length);
  for (const review of [...audit.reviews, ...audit.display_reviews, ...audit.hosts.reviews, ...audit.insects.reviews]) {
    assert.match(audit.sources[review.source].sha256, /^[a-f0-9]{64}$/);
    assert.ok(review.locator && review.reason && review.printed_page && review.pdf_page, review.insect_id);
  }
  for (const { before, after } of audit.reviews.flatMap(review => review.rows)) {
    assert.deepEqual(byId.get((before || after).record_id), after ?? undefined);
  }
  for (const { after } of audit.display_reviews) {
    for (const row of after) assert.deepEqual(byId.get(row.record_id), row);
  }
  const changed = audit.reviews[0].rows[0].after;
  const other = notes.filter(row => row.record_id !== changed.record_id);
  for (const trial of [other, [...notes, changed], [...other, { ...changed, page: '' }],
    [...other, { ...changed, content: changed.content + '。' }], [...notes, { ...changed, record_id: 'new' }]]) {
    assert.throws(() => verifyAdultEcologyRows(root, trial));
  }
  const retired = audit.hosts.reviews.find(x => !x.rows[0].after).rows[0].before;
  assert.throws(() => verifyAdultEcologyHosts(root, [...hosts, retired]), /Unexpected reviewed host/);
});

test('化性の推定や地域、出典を維持し、幼虫期・飼育・調査回数とは区別する', () => {
  const text = '温暖地では年2化で卵越冬と推定される。';
  assert.deepEqual(splitEcologyOccurrence(text), {
    occurrence: ['温暖地では年2化と推定される。'], ecology: ['温暖地では卵越冬と推定される。'],
  });
  const result = buildInsectDetailNotes({ generalNotes: [{ type: '生態情報', reference: '図鑑', page: '51', content: text }] });
  assert.deepEqual(result.seasonRecords[0].sources, ['図鑑 p. 51']);
  assert.deepEqual(result.ecologyNotes[0].sources, ['図鑑 p. 51']);
  assert.deepEqual(splitEcologyOccurrence('年1化であるが、幼虫は9月に見られる。').ecology, ['幼虫は9月に見られる。']);
  for (const sentence of ['年1化。', '本州では年２化。', '年に数回発生する。', '多化性と考えられる。', '北海道では年によって2化の可能性がある。']) {
    assert.deepEqual(splitEcologyOccurrence(sentence).occurrence, [sentence]);
    assert.deepEqual(parseInsectDetailSeason([sentence]).months, []);
  }
  for (const sentence of ['年1回の調査で成虫を確認した。', '飼育では年2化した。', '年2化の系統を放飼した。',
    '幼虫は年2回出現する。', '春に大発生した。', '冬は幼虫で越す。', '夏の季節風に乗って飛来する。']) {
    assert.deepEqual(splitEcologyOccurrence(sentence).ecology, [sentence]);
  }
});

test('国内の成虫期は、外国・飼育・図版標本・単発採集・陰性調査・幼虫月と区別する', () => {
  const expected = {
    '0076': [], '0113': [], '0783': [10, 11], '0818': [10], '0838': [6], 1045: [],
    1194: [5, 8, 9], 1195: [6, 8], 1196: [6, 9], 1197: [5, 8], 1199: [5, 8], 1203: [6, 7],
    1265: [9, 10, 11], 1344: [6], 2146: year, 2284: year, 2317: year, 3679: year, 4001: [8], 4007: [],
    4115: [4, 5, 6, 7, 8], 4330: [], 4342: [6], 4357: [], 4461: [], 4549: [], 4818: [],
    5694: [5, 6], 5940: [5, 6, 8, 9], 6144: [7, 8], 10012: [2, 3, 4], 10030: [], 10057: [7],
    10104: [5, 6, 7, 8, 9], 10108: [6], 10127: [], 10136: [3, 4, 5, 8, 9, 10], 10138: [5, 6],
    20199: [], 20219: [], 20258: [3, 5, 7, 8, 9, 10, 11], 20271: year, 20279: [], 20318: [3, 4, 5, 6, 7, 8, 9, 10, 11],
    20731: [6, 7, 10], 21745: [6, 7], 21747: [6], 23210: [9, 10],
  };
  for (const [id, values] of Object.entries(expected)) {
    assert.deepEqual(months(id), values, id);
    assert.deepEqual(getInsectSeasonMonths({ _detail: false, emergenceTime: season(id) }), values, id);
  }
  assert.match(season(2317), /多化性と考えられる/);
  assert.match(ecology(1197), /終齢で越冬/);
  assert.doesNotMatch(ecology(1197), /年2化|成虫とな|羽化/);
  assert.match(ecology(20219), /季節風/);
  assert.match(ecology(23210), /吸蜜/);
  assert.doesNotMatch(season(4461), /7月|12月/);
  assert.ok(audit.supplementary_evidence.some(row => row.insect_id === 'species-4461' && row.decision === 'needs_review'));
});

test('通常期と条件付きの出現、国内と国外の混在を区別する', () => {
  assert.deepEqual(calendar(10012).months, [4]);
  assert.deepEqual(calendar(10012).fuzzyMonths, [2, 3]);
  assert.deepEqual(calendar(10104).months, [5, 6, 7]);
  assert.deepEqual(calendar(10104).fuzzyMonths, [8, 9]);
  assert.deepEqual(calendar(2146).months, year);
  assert.deepEqual(calendar(2284).fuzzyMonths, year);
  assert.deepEqual(calendar(20271).months, [10, 11]);
  const parse = text => parseInsectDetailSeason([text]);
  assert.deepEqual(parse('中国地方では5〜6月に出現する。').months, [5, 6]);
  assert.deepEqual(parse('台湾では5〜9月に、日本では7月に現れる。').months, [7]);
  assert.deepEqual(parse('国外では年間を通して出現する。').months, []);
  assert.deepEqual(parse('年間を通じて数回出現する。').months, []);
  assert.deepEqual(parse('夏世代は8月下旬に成虫となる。').fuzzyMonths, []);
  assert.deepEqual(parse('台湾南部では一年中発生する。').fuzzyMonths, []);
});

test('原典にある国外・飼育・推定の条件を保持し、採集と摂食の関係を区別する', () => {
  const historicalHosts = projectNext33PriorRows(hosts, 'hostplants', { strict: true });
  const records = new Map(historicalHosts.map(r => [r.record_id, normalizeHostRecord(r)]));
  for (const { before, after } of audit.hosts.reviews.flatMap(r => r.rows)) {
    const record = records.get((before || after).record_id);
    if (!after) {
      assert.equal(record, undefined);
      continue;
    }
    assert.equal(record.plantPart, after.plant_part);
    assert.equal(record.observationType, after.observation_type);
    if (['摂食未確認', '採集植物', '産卵植物'].includes(record.observationType)) {
      assert.equal(getPlantRecordRole(record), 'collection');
      assert.ok(!getFoodWebPlantRole(record, record.name));
    }
  }
  assert.equal(records.get('hostplant-905481').plantPart, '花');
  assert.equal(records.get('hostplant-905481').observationType, '国外');
  assert.equal(records.get('hostplant-002783').observationType, '飼育');
  assert.deepEqual(hosts.filter(x => x.insect_id === 'species-1196').map(x => x.plant_name), ['ヨシ']);
  assert.deepEqual(hosts.filter(x => x.insect_id === 'species-1195').map(x => x.plant_name).sort(), ['サトウキビ', 'ススキ']);
});

test('月だけの重複は同一出典で月・旬・範囲が合うときだけまとめる', () => {
  const record = (content, reference = '図鑑', page = '9') => ({ type: '出現時期', content, reference, page });
  const listed = (...generalNotes) => buildInsectDetailNotes({ generalNotes }).seasonRecords;
  const full = record('成虫は年2化し、4〜5月と7月に発生する。');
  const simple = record('4月～5月と7月', '図鑑', '');
  assert.deepEqual(listed(simple, full), [{ content: full.content, sources: ['図鑑 p. 9'] }]);
  assert.deepEqual(listed(full, simple), listed(simple, full));
  assert.equal(listed(record('4〜5月と7月', '他の図鑑'), full).length, 2);
  assert.equal(listed(record('4〜5月と7月', '図鑑', '3'), full).length, 2);
  assert.equal(listed(record('4月と5月と7月'), full).length, 2);
  assert.equal(listed(record('4月下旬〜5月と7月'), full).length, 2);
  assert.equal(listed(record('7月'), full).length, 2);
  assert.equal(listed(simple, record('台湾では4〜5月と7月に発生する。')).length, 2);
  assert.equal(listed(record('6〜7月'), record('本州では年2化。')).length, 2);
  assert.equal(listed(record('6〜7月'), record('成虫は6〜7月上旬に出現する。')).length, 2);
  assert.deepEqual(months('0065'), [4, 5, 7]);
});

test('文献別の根拠を保ち、科や属を個別植物に置き換えない', () => {
  assert.deepEqual(months('0880'), [4, 5, 7, 8, 9]);
  assert.deepEqual(months(2131), [6, 10]);
  assert.match(season(2131), /屋久島で10月に採集された雄1頭/);
  assert.match(season(2131), /本州では6月初め/);
  assert.deepEqual(calendar(2282).fuzzyMonths, year);
  assert.deepEqual(calendar(23154).fuzzyMonths, year);
  assert.deepEqual(calendar(3476).months.sort((a, b) => a - b), [1, 5, 6, 9, 10]);
  assert.match(ecology(3728), /ブナ科、ニレ科、バラ科/);
  const inGuide = id => hosts.filter(row => row.insect_id === 'species-' + id && row.reference.startsWith('日本産蛾類標準図鑑'))
    .map(row => row.plant_name).sort();
  assert.deepEqual(inGuide(3728), ['チャノキ']);
  assert.deepEqual(inGuide(4560), ['ヤナギ属', 'ヤマナラシ属']);
  assert.deepEqual(inGuide('0880'), ['オクノカンスゲ', 'カサスゲ', 'シラスゲ', 'ショウジョウスゲ', 'ナキリスゲ', 'ヒロバスゲ'].sort());
});

test('採集期を抽出し、産地、越冬後の生存、行動、飼育記録と区別する', () => {
  for (const statement of ['成虫は5〜9月に採れている。', '北海道では6月に採れる。', '四国では7月に成虫の記録がある。',
    '年に少なくとも2化する。', '暖地では多化する。']) {
    assert.deepEqual(splitEcologyOccurrence(statement), { occurrence: [statement], ecology: [] });
  }
  for (const statement of ['幼虫は5〜9月に採れている。', '7月に雄1頭が採れている。', '3月に採集された幼虫から羽化した。']) {
    assert.deepEqual(splitEcologyOccurrence(statement), { occurrence: [], ecology: [statement] });
  }
  assert.deepEqual(months(1873), [5, 6, 7, 8, 9]);
  assert.match(season(1873), /本州/);
  assert.doesNotMatch(ecology(1873), /月/);
  assert.match(ecology(1890), /ヨーロッパ/);
  assert.match(ecology(1893), /虫こぶ/);
  assert.match(ecology(4163), /昼飛性.*板取杉原谷/);
  assert.doesNotMatch(season(4163), /昼飛性|板取杉原谷/);
  assert.deepEqual(months(4163), [4, 5, 6, 7, 9]);
  assert.deepEqual(months(3862), [3]);
  assert.deepEqual(months(3903), year);
  assert.deepEqual(months(4381), [2, 3, 4, 5, 12]);
  assert.deepEqual(months(4384), [4, 7, 8]);
  assert.deepEqual(months(4402), []);
  assert.match(season(4402), /台湾/);
  assert.match(ecology(4402), /徳之島/);
  assert.deepEqual(months(4643), [5, 7, 8, 9]);
  assert.match(season(4643), /年2化の可能性/);
  assert.match(ecology(4643), /飼育下/);
  assert.deepEqual(months(22694), [10]);
  assert.match(ecology(22694), /翌年7月頃まで生存/);
  assert.doesNotMatch(ecology(22694), /秋に出現/);
});

test('春から秋は連続した目安とし、明示月・屋内・飼育・生存期間を区別する', () => {
  const parse = text => parseInsectDetailSeason([text]);
  const range = [3, 4, 5, 6, 7, 8, 9, 10, 11];
  assert.deepEqual(parse('春と秋').fuzzyMonths, [3, 4, 5, 9, 10, 11]);
  assert.deepEqual(parse('春から秋').fuzzyMonths, range);
  assert.deepEqual(parse('春から秋').months, []);
  assert.deepEqual(parse('屋外では5月に、屋内では3月に見られる。').months, [5]);
  assert.deepEqual(calendar(1309).fuzzyMonths, range);
  assert.deepEqual(calendar(1309).months, []);
  assert.match(season(1309), /屋内では真冬/);
  assert.deepEqual(months(22402), [5, 6, 7, 8]);
  assert.deepEqual(months(22665), [4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual(calendar(22665).fuzzyMonths, []);
  assert.match(ecology(22665), /飼育下/);
  assert.deepEqual(months(5757), [8, 9]);
  assert.deepEqual(calendar(5759).fuzzyMonths, [6, 7, 8]);
  assert.deepEqual(months(5760), [8, 9]);
});

test('ツツミノガの頁またぎ、寄主の分類階級、採集のみの記録を原本に合わせる', () => {
  const plants = id => hosts.filter(x => x.insect_id === 'species-' + id).map(x => x.plant_name).sort();
  assert.deepEqual(months(1043), [6, 7]);
  assert.deepEqual(months(1044), [6, 7]);
  assert.match(ecology(1044), /越冬後も摂食/);
  assert.doesNotMatch(season(1044), /摂食/);
  assert.deepEqual(plants(1044), ['シラカンバ', 'オノオレカンバ'].sort());
  assert.deepEqual(plants(3903), ['オキナワテイカカズラ']);
  assert.deepEqual(plants(4558), ['ヤナギ属', 'ヤマナラシ属', 'ジャヤナギ'].sort());
  const c = hosts.find(x => x.insect_id === 'species-4384');
  assert.equal(c.plant_name, 'モクマオウ属');
  assert.match(c.notes, /セイシェル/);
  assert.equal(c.observation_type, '採集植物');
});

test('植物名の誤読・重複と国外の寄主、疑問符が付く寄主候補を区別する', () => {
  const records = id => hosts.filter(x => x.insect_id === 'species-' + id);
  const plants = id => records(id).map(x => x.plant_name).sort();
  assert.deepEqual(records('H203').filter(x => x.reference === 'ハムシハンドブック').map(x => x.plant_name).sort(), ['コンロンソウ', 'ダイコン'].sort());
  assert.equal(records(4732).find(x => x.plant_name === 'シマアザミ').plant_family, 'キク科');
  assert.ok(!plants(4732).some(p => /シマザサ|ニセアカシア/.test(p)));
  assert.deepEqual(plants(1300), []);
  assert.match(ecology(1300), /寄主植物は不明/);
  assert.deepEqual(plants(5362), ['Cocculus属', 'Menispermum属']);
  assert.ok(records(5362).every(x => x.observation_type === '国外' && x.plant_part === ''));
  assert.deepEqual(plants(5376), ['ムクゲ', 'オクラ', 'ハイビスカス', 'フヨウ', 'ローゼル'].sort());
  assert.equal(plants('0774').filter(x => x === 'マルバアサガオ').length, 1);
  assert.match(ecology('0774'), /成虫で越冬/);
  assert.match(season(4694), /年2化/);
  assert.doesNotMatch(ecology(4694), /年2化/);
  assert.deepEqual(months(4694), [5, 6, 8, 9]);
  assert.deepEqual(plants(23152), ['リンゴ', 'カイドウ', 'ハナカイドウ', 'マルメロ？'].sort());
  const doubtful = records(23152).find(x => x.plant_name === 'マルメロ？');
  assert.equal(doubtful.observation_type, '摂食未確認');
  assert.equal(doubtful.plant_part, '');
  assert.match(ecology(23152), /葉裏.*ねじれ/);
  assert.doesNotMatch(season(23152), /巻葉|ねじれ/);
});

test('写真の個体・種単位の共通記載は時期の本文に限り、別の亜種の月を補わない', () => {
  assert.match(season(23075), /写真の個体.*6月中旬/);
  assert.deepEqual(months(23075), []);
  assert.match(ecology(23075), /行動は活発/);
  assert.deepEqual(months(21110), [9, 10, 11]);
  assert.match(ecology(21110), /卵で越冬/);
  assert.match(ecology(21179), /大きなコロニー/);
  assert.doesNotMatch(season(21179), /コロニー/);
  for (const id of [21225, 21226]) {
    assert.deepEqual(months(id), []);
    assert.match(season(id), /春から初夏.*亜種の区別なし/);
    assert.doesNotMatch(season(id), /巻く/);
    assert.match(ecology(id), /下向きに巻く/);
    assert.match(hosts.find(x => x.insect_id === 'species-' + id && x.reference === '日本原色アブラムシ図鑑').notes, /コロニーは春に大きく夏に小さい/);
  }
  assert.deepEqual(months(1995), [4, 5, 11]);
  assert.match(ecology(1995), /羽化の記録は10月/);
  assert.doesNotMatch(ecology(1995), /11月/);
  const lichen = hosts.filter(row => row.insect_id === 'species-5026' && row.reference === '坂部元宏 (1988)');
  assert.equal(lichen.length, 1);
  assert.equal(lichen[0].record_id, 'hostplant-913349');
  assert.match(lichen[0].notes, /摂食の確認はない/);
  assert.equal(getFoodWebPlantRole(normalizeHostRecord(lichen[0]), 'オオキゴケ'), null);
});

test('春の蛾の出現月を蛹越冬から分け、比較・飼育由来の推定・幼虫期を誤集計しない', () => {
  assert.deepEqual(months(3784), [3, 4, 5, 6]);
  assert.match(season(3784), /場所によっては5〜6月/);
  assert.doesNotMatch(ecology(3784), /月に出現|発生がやや/);
  assert.match(ecology(3787), /蛹で越冬/);
  assert.deepEqual(months(3787), [3, 4]);
  assert.deepEqual(months(5773), [7, 8, 9, 10]);
  assert.match(season(5773), /初夏/);
  assert.match(ecology(5773), /夏眠.*幼虫は4月/);
  assert.deepEqual(months(5620), [4, 5, 6]);
  assert.match(ecology(5620), /幼虫は6〜7月/);
  assert.ok(hosts.some(x => x.insect_id === 'species-5620' && x.plant_name === 'メダケ'));
  assert.deepEqual(hosts.filter(x => x.insect_id === 'species-20905').map(x => x.plant_name), ['ユウガギク']);
  assert.equal(season(20905), '');
  assert.match(ecology(20905), /冠毛を付けない/);
  for (const id of [1356, 5359]) {
    assert.match(season(id), /飼育記録に基づく推定.*7月/);
    assert.deepEqual(months(id), []);
  }
  assert.match(season(21000), /年4世代/);
  assert.deepEqual(months(21000), []);
  assert.match(season(21138), /新梢が伸びる時期/);
  assert.deepEqual(months(21138), []);
  assert.match(season(20401), /八重山諸島.*周年発生/);
  assert.deepEqual(months(20401), year);
  assert.match(season(20176), /年1化にとどまることもある/);
  assert.match(ecology(20176), /蛹が休眠/);
});

test('消失や死体の記録は出現月から除き、別の月の肯定的な観察を保持する', () => {
  const parse = text => parseInsectDetailSeason([text]);
  for (const [text, main] of [
    ['7月に見られなくなり、9月に再び発生した。', [9]],
    ['7月に確認した成虫が見られなくなった。', [7]],
    ['7月の調査では成虫が見られず、8月に出現した。', [8]],
    ['2012年の調査では9月に姿を消し、11月に再確認された。', []],
    ['7月上旬から約2か月間、セイタカアワダチソウ上で本種が見られなくなった。', []],
    ['1948年12月23日に拾得された死体1例を除き、4〜11月に採集された。', [4, 5, 6, 7, 8, 9, 10, 11]],
    ['9月には死体だけが見つかった。', []],
    ['飼育では2月に羽化し、野外では5月に見られる。', [5]],
    ['北海道では7月、飼育では9月に現れた。', [7]],
    ['奄美大島と台湾では7月に出現する。', [7]],
    ['熱帯・亜熱帯では一年中発生し、沖縄では8月に採れる。', [8]],
    ['台湾ではほぼ一年中、沖縄では7〜9月に発生する。', [7, 8, 9]],
    ['北海道では6月、台湾では8月に見られる。', [6]],
  ]) {
    assert.deepEqual(parse(text).months, main, text);
    assert.deepEqual(parse(text).fuzzyMonths, [], text);
  }
  assert.deepEqual(parse('早春から夏にかけて発生する。').fuzzyMonths, [2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(parse('冬の短い期間を除き、ほぼ一年中見られる。').fuzzyMonths, [3, 4, 5, 6, 7, 8, 9, 10, 11]);
});

test('チョウの地域別の時期と出典ページを保持し、まれな採集期と条件付きの月は目安にする', () => {
  const text = buildInsectDetailNotes(insect(20201)).seasonRecords.find(row => row.content.includes('神奈川県'));
  assert.match(text.content, /3〜11月/);
  assert.equal(getSourceLink(text.sources[0]), 'https://www.pref.kanagawa.jp/documents/51739/202203_guidebook.pdf#page=14');
  assert.deepEqual(calendar(20208).months, []);
  assert.deepEqual(calendar(20208).fuzzyMonths, [3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.deepEqual(months(20319), []);
  assert.match(season(20319), /熱帯地域/);
  for (const [id, definite, probable] of [
    [20172, [5, 6, 7], [9]],
    [20326, [6, 7, 8], [9]],
    [20364, [6, 7], [9]],
    [23306, [3, 4, 5, 6, 7, 8], [10]],
  ]) {
    assert.deepEqual(calendar(id).months.sort((a, b) => a - b), definite);
    assert.deepEqual(calendar(id).fuzzyMonths, probable);
  }
  assert.deepEqual(months(20397), year);
});

test('チョウの隣接種の食草を除外し、産卵のみ記載された植物を摂食に数えない', () => {
  const records = id => hosts.filter(row => row.insect_id === 'species-' + id);
  const plants = id => records(id).map(row => row.plant_name).sort();
  assert.deepEqual(plants(20319), ['オギノツメ']);
  assert.deepEqual(plants(20345), ['ヒラミカンコノキ']);
  assert.ok(plants(20419).includes('アズマネザサ'));
  assert.ok(!plants(20419).includes('ヌカキビ'));
  assert.deepEqual(plants(20328), ['ガンコウラン', 'チングルマ', 'コケモモ', 'キバナシャクナゲ', 'クロマメノキ'].sort());
  for (const row of records(20328)) {
    assert.equal(row.observation_type, '文献');
    assert.match(row.notes, /葉裏への産卵.*摂食を直接観察したかは明記なし/);
    assert.equal(row.plant_part, '');
  }
  assert.deepEqual(plants(20388), ['タイワンタシロカズラ']);
  assert.equal(records(20388)[0].observation_type, '国外');
  assert.deepEqual(plants(20406), ['ダイジョ', 'ソメモノイモ', 'ニガカシュウ', 'ナガイモ'].sort());
  assert.match(records(20406).find(r => r.plant_name === 'ニガカシュウ').notes, /マルバドコロ/);
  assert.match(records(20335).find(r => r.plant_name === 'エゾアオイスミレ').notes, /マルバケスミレ/);
  assert.match(records(20335).find(r => r.plant_name === 'マルバスミレ').notes, /ケマルバスミレ/);
  for (const [id, plant] of [[20375, 'スズメノカタビラ'], [20419, 'コヌカグサ']]) {
    const record = normalizeHostRecord(records(id).find(row => row.plant_name === plant));
    assert.equal(record.observationType, '産卵植物');
    assert.equal(getPlantRecordRole(record), 'collection');
    assert.equal(getFoodWebPlantRole(record, record.name), null);
  }
});

test('チョウの和名・学名を図鑑の種見出しに対応させ、セセリチョウ科の亜科を区別する', () => {
  const byId = new Map(taxa.map(row => [row.insect_id, row]));
  for (const [id, name, taxon] of [
    [20326, 'ホソバヒョウモン', 'Clossiana thore'], [20328, 'アサヒヒョウモン', 'Clossiana freija'],
    [20341, 'タイワンキマダラ', 'Cupha erymanthis'], [20359, 'ベニヒカゲ', 'Erebia neriene'],
    [20364, 'シロオビヒメヒカゲ', 'Coenonympha hero'], [20368, 'ヤエヤマウラナミジャノメ', 'Ypthima yayeyamana'],
    [20375, 'キマダラモドキ', 'Kirinia fentoni'], [20388, 'ウスコモンマダラ', 'Tirumala limniace'],
    [20399, 'シロオビマダラ', 'Euploea camaralzeman'], [20406, 'コウトウシロシタセセリ', 'Tagiades trebellius'],
  ]) {
    const row = byId.get('species-' + id);
    assert.equal(row.japanese_name, name);
    assert.equal(row.genus + ' ' + row.species, taxon);
    assert.ok(row.scientific_name.startsWith(taxon + ' '));
  }
  for (const [subfamily, ids] of [
    ['Pyrginae', [20406, 20407, 20408, 20409, 20410]],
    ['Coeliadinae', [23306, 20401, 20403, 20404, 20405]],
    ['Hesperiinae', [20427, 20428]],
  ]) {
    for (const id of ids) assert.equal(byId.get('species-' + id).subfamily, subfamily);
  }
});

test('幼虫の発生、飼育羽化、種全体の記録、国外の化性を日本の成虫月へ入れない', () => {
  const checked = {
    '0147': [], '0218': [], '0961': [], 1052: [6, 7], 1536: [], 1541: [4, 5], 1585: [6, 8],
    1596: [4], 1615: [], 1617: [6], 4197: [6, 7], 4286: [5, 6, 7, 8], 4344: [4, 5, 9, 10],
    4437: [5, 6, 8], H303: [4, 5, 6, 7, 8, 9, 10], H304: [], H305: [],
  };
  for (const [id, expected] of Object.entries(checked)) assert.deepEqual(months(id), expected, id);
  assert.match(ecology('0147'), /10月に採集された幼虫/);
  assert.match(season(1536), /中国では年2化/);
  assert.match(ecology(1536), /静岡県磐田市/);
  assert.match(season(3741), /屋久島.+年3化の可能性/);
  assert.match(ecology(3741), /幼虫で越冬/);
  assert.match(ecology(1615), /性フェロモン/);
  assert.match(ecology(1617), /誘引は知られていない/);
  assert.doesNotMatch(season(1617), /フェロモン/);
  assert.equal(buildInsectDetailNotes(insect('0910')).seasonRecords.length, 1);
  assert.match(season(6047), /生き残った個体/);
  assert.match(season(6047), /暖地/);
});

test('寄主と他種の和名・営繭場所・飼育植物・産地を区別し、原著ごとの証拠を残す', () => {
  const records = (id, plant) => hosts.filter(r => r.insect_id === 'species-' + id && r.plant_name === plant);
  const only = (id, plant, ref = '') => {
    const selected = records(id, plant).filter(r => r.reference.includes(ref));
    assert.equal(selected.length, 1, id + ' ' + plant);
    return selected[0];
  };
  for (const [id, wrong] of [['0638', 'イボタコスガ'], ['0998', 'イスノキ'], [1057, 'イソツツジ'],
    [1574, 'ヤブガラシ'], [3809, 'クロガネモチ'], ['H304', 'ウリ類'], ['H305', 'ウリ類']]) {
    assert.equal(records(id, wrong).length, 0, wrong);
  }
  assert.equal(only('0638', 'ミヤマイボタ').observation_type, '文献');
  assert.equal(only('0335', 'ピラカンサ類').observation_type, '飼育');
  assert.equal(only('0910', 'コナラ', '標準図鑑3').plant_part, '樹皮下');
  assert.equal(only('0695', 'スイカズラ', '標準図鑑3').plant_part, '');
  assert.equal(only(1100, 'ミヤマアキノキリンソウ', '標準図鑑3').observation_type, '国外');
  assert.equal(only(1585, 'オキナワウラジロガシ').observation_type, '摂食未確認');
  assert.equal(only(3809, 'タラヨウ').observation_type, '飼育');
  assert.equal(records(3896, 'ウラジロエノキ').length, 2);
  const field = only(3896, 'ウラジロエノキ', 'ga-tsushin-201-tanahara-e-1998');
  assert.equal(field.observation_type, '野外（国内）');
  assert.match(field.notes, /名護市で幼虫4頭を採集/);
  const guide = only(3896, 'ウラジロエノキ', '日本産蛾類標準図鑑1');
  assert.equal(guide.observation_type, '文献');
  assert.equal(guide.plant_part, '');
  assert.equal(only(22592, 'カラスザンショウ').record_id, 'host-kamikiri-comprehensive-1ec2dd92fdd34f');
  assert.match(only(1541, 'ハイキビ', '標準図鑑3').notes, /Panicum repens/);
  assert.match(only(1541, 'ハイキビ', 'tominaga').notes, /東風平町/);
  assert.equal(only(6047, 'サザンカ').observation_type, '摂食未確認');
  assert.match(only(6047, 'サザンカ').notes, /花を食べない/);
  assert.deepEqual(records(20190, 'コクサギ').map(r => r.observation_type).sort(), ['摂食未確認', '飼育'].sort());
  for (const plant of ['アベマキ', 'アラカシ']) {
    assert.deepEqual(records(20248, plant).map(r => r.observation_type).sort(), ['文献', '飼育'].sort());
  }
});

test('冬夜蛾の隣接する種の寄主、飼育成功と未確認、旧出典名を区別する', () => {
  const records = id => hosts.filter(h => h.insect_id === 'species-' + id);
  const plants = id => records(id).map(h => h.plant_name).sort();
  assert.deepEqual(plants(6017), 'ダイズ アズキ ヤハズエンドウ ジャガイモ タバコ テンサイ ネギ ノゲシ サクラ類 ユリ類'.split(' ').sort());
  assert.deepEqual(plants(6123), '広葉樹 キブシ クヌギ エドヒガン シダレヤナギ クリ ケヤキ エノキ ミズキ サクラ類'.split(' ').sort());
  assert.equal(records(6123).find(h => h.plant_name === 'キブシ').observation_type, '野外（国内）');
  assert.deepEqual(plants(6129), 'ヨモギ イタドリ ギシギシ ハマエンドウ クララ'.split(' ').sort());
  assert.ok(hosts.every(h => !h.reference.includes('日本のキリガ')));
  for (const [id, plant] of [[6016, 'カシワ'], [6049, 'シナノキ']]) {
    const record = normalizeHostRecord(records(id).find(h => h.plant_name === plant));
    assert.equal(record.observationType, '摂食未確認');
    assert.equal(getFoodWebPlantRole(record, record.name), null);
  }
});

test('原報と著者自身の訂正に従い食草の別名・誤記・飼育結果を区別する', () => {
  const records = hosts.filter(h => h.insect_id === 'species-6021');
  assert.ok(!records.some(h => ['ナガボノワレモコウ', 'ホロムイイチゴ'].includes(h.plant_name)));
  const wild = records.filter(h => h.observation_type === '野外（国内）');
  assert.deepEqual(wild.map(h => h.plant_name).sort(), ['ホザキシモツケ', 'ヤチイチゴ'].sort());
  assert.match(wild.find(h => h.plant_name === 'ホザキシモツケ').notes, /小木（1989）で訂正/);
  assert.match(wild.find(h => h.plant_name === 'ヤチイチゴ').notes, /ホロムイイチゴ/);
  const keyaki = hosts.filter(h => h.insect_id === 'species-5791' && h.plant_name === 'ケヤキ');
  assert.equal(keyaki.length, 2);
  assert.ok(keyaki.every(h => !h.plant_part && !h.observation_type.startsWith('野外')));
  assert.match(keyaki.find(h => h.record_id === 'hostplant-913361').notes, /幹の下部.*1頭が羽化.*著者の推定/);
  const asunaro = hosts.find(h => h.insect_id === 'species-6112' && h.plant_name === 'アスナロ');
  assert.match(asunaro.notes, /幼虫1頭.*成虫は得られなかった/);
});

test('国内の寄主が未知の種に欧州の寄主や国外の飼育例を転記しない', () => {
  const records = id => hosts.filter(h => h.insect_id === 'species-' + id);
  const europe = records(20439);
  assert.deepEqual(europe.map(h => h.plant_name).sort(), 'コケモモ類 セイヨウスモモ オオバコ属 ヤナギ類 コナラ属'.split(' ').sort());
  assert.ok(europe.every(h => h.observation_type === '国外'));
  assert.deepEqual(records(20440).filter(h => h.observation_type !== '国外').map(h => h.plant_name).sort(), ['ハクサンチドリ', 'ミツガシワ'].sort());
  assert.equal(records(20769).filter(h => h.observation_type === '飼育（国外）').length, 4);
});

test('飼育の羽化時期、採集の偏り、別種との比較から成虫の月を補わない', () => {
  assert.deepEqual(months(6034), [4]);
  assert.match(ecology(6034), /飼育下では9月に羽化/);
  assert.deepEqual(months(6035), [1, 2, 3, 4, 11, 12]);
  for (const id of [4863, 5272, 20981, 22012, 22135]) assert.deepEqual(months(id), [], String(id));
  assert.match(season(4863), /秋の採集記録が多い.*低温期を除き/);
  assert.match(season(5272), /春のキリガ類/);
  assert.match(ecology(22012), /9月に食害材/);
  assert.match(ecology(2071), /成虫で越冬する可能性/);
  assert.match(season(5431), /詳しい化性は不明/);
  assert.equal(ecology(5431), '成虫で越冬する。');
  assert.match(season(20981), /有翅形の出現期間は短い/);
  assert.doesNotMatch(ecology(20981), /出現期間/);
  const statement = '詳しい化性は不明。';
  assert.deepEqual(splitEcologyOccurrence(statement), { occurrence: [statement], ecology: [] });
});

test('杉（1983）の論文名を329頁に合わせ、過去の書誌の照合では原データを復元する', () => {
  const info = audit.bibliography_title_correction;
  const live = read(info.path);
  assert.match(live, /key: "ga-tsushin-121-p329-sugi",\s+title: "ヒノキを食樹とするケンモンキリガの幼虫"/);
  const reviewed = projectFuture8PriorBib(info.path, live);
  const past = beforeEcologyBibliography(reviewed);
  assert.equal(past, reviewed.replace('ヒノキを食樹とするケンモンキリガの幼虫', 'ヒノキを食とするケンモンキリガの幼虫'));
  assert.equal(beforeEcologyBibliography(live + '!'), live + '!');
  assert.equal(getSourceLink('ga-tsushin-121-p329-sugi'), 'https://publ.moth.jp/tsushin/101-150/jhj121.pdf#page=1');
});


test('adult ecology taxonomy historical view accepts only the exact I4 successor or predecessor', () => {
  const f = readI4Audit(root);
  const prior = projectI4PriorRows(taxa, 'insects', { root, strict: true });
  assert.doesNotThrow(() => verifyAdultEcologyTaxa(root, taxa));
  assert.doesNotThrow(() => verifyAdultEcologyTaxa(root, prior));
  for (const r of f.insects.rows) {
    assert.throws(() => verifyAdultEcologyTaxa(root, taxa.map(x => x.insect_id === r.id ? r.before : x)), /Unexpected I4 exact row successor/);
    assert.throws(() => verifyAdultEcologyTaxa(root, taxa.map(x => x.insect_id === r.id ? {...x, author: x.author + '誤'} : x)), /Unexpected I4 exact row successor/);
  }
  for (const malformed of [
    [...taxa, taxa[0]],
    taxa.slice(1),
    [{...taxa[0], notes: taxa[0].notes + '誤'}, ...taxa.slice(1)],
  ]) assert.throws(() => verifyAdultEcologyTaxa(root, malformed), /Unexpected I4 exact row successor/);
});
