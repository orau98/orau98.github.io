import {projectMemo1PriorRaw} from './helpers/fifteenth-memo1-successor.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import Papa from 'papaparse';
import { parseInsectDetailSeason } from '../src/utils/insectDetailNotes.js';
import { collectGeneralNoteIssues } from '../scripts/lib/generalNoteQuality.mjs';
import { notesBeforeDecemberRecheck } from './fixtures/general-note-december-recheck.mjs';

const csv = projectMemo1PriorRaw(fs.readFileSync(new URL('../normalized_data/general_notes.csv', import.meta.url), 'utf8'),'general_notes',{strict:true});
const parsed = Papa.parse(csv, { header: true, skipEmptyLines: true });
assert.deepEqual(parsed.errors, []);
const current = new Map(parsed.data.map(row => [row.record_id, row]));
assert.equal(current.size, parsed.data.length);

test('December source recheck preserves the November history and checks revised facts separately', () => {
  const before = structuredClone(current);
  const previous = notesBeforeDecemberRecheck(current);
  assert.deepEqual(current, before);
  for (const [id, page, oldText, newText] of [
    ['1002622', '125', '第8節', '第8腹節'],
    ['1002651', '132-133', '黄赤色', '暗赤色'],
    ['1004235', '137', '9月上旬', '9月上中旬'],
    ['1001376', '141', '若齢幼虫', '初齢幼虫'],
    ['1001380', '143', '都市部等', '都市部近郊'],
    ['1002677', '143', '記録は少ない', '夜間採集では得にくい'],
  ]) {
    const key = 'note-' + id;
    const row = current.get(key);
    assert.equal(row.reference, '日本産蛾類標準図鑑2', id);
    assert.equal(row.page, page, id);
    assert.ok(previous.get(key).content.includes(oldText), id);
    assert.ok(!previous.get(key).content.includes(newText), id);
    assert.ok(row.content.includes(newText), id);
  }
  assert.ok(current.get('note-1002651').content.includes('白い亜背線'));
  // Vol. II p. 137 predates the split. Kobayashi (2021), Tinea 25(4):245,247,
  // separates S. kimurai from S. nachiensis (see the 2026-11-27 ledger).
  // https://publ.moth.jp/tinea/tinea25-4.pdf#page=51
  const nachiensis = current.get('note-1003788');
  assert.deepEqual(nachiensis, previous.get('note-1003788'));
  assert.equal(nachiensis.insect_id, 'species-4614');
  assert.equal(nachiensis.page, '137');
  assert.equal(nachiensis.content, '成虫は3〜5月、7〜8月に出現する。');
  assert.deepEqual(parseInsectDetailSeason([nachiensis.content]).months, [3, 4, 5, 7, 8]);
  for (const [key, row] of current) {
    if (JSON.stringify(row) !== JSON.stringify(previous.get(key))) {
      assert.deepEqual(collectGeneralNoteIssues(row), [], key);
    }
  }
});

test('December ledger substitution, row reversions, insect reassignment and unrelated drift fail closed', () => {
  assert.throws(() => notesBeforeDecemberRecheck(current, Buffer.from('tamper')), /ledger changed/);
  const previous = notesBeforeDecemberRecheck(current);
  for (const key of ['note-1002677', 'note-200363', 'note-1002651-adult-season', 'note-1000835']) {
    const altered = new Map(current);
    const row = current.get(key);
    const prior = previous.get(key);
    altered.set(key, prior.content !== row.content || prior.insect_id !== row.insect_id
      ? prior : { ...row, content: row.content + '改変' });
    assert.throws(() => notesBeforeDecemberRecheck(altered), /note-|population mismatch/);
  }
});

test('Volume I source names, dates, larval stages and actual page survive replay', () => {
  const previous = notesBeforeDecemberRecheck(current);
  for (const id of ['note-1002586', 'note-1002586-adult-season']) {
    assert.equal(previous.get(id).page, '329');
    assert.equal(current.get(id).page, '332');
    assert.equal(current.get(id).content, previous.get(id).content);
  }
  assert.equal(current.get('note-1002435').insect_id, 'species-4178');
  assert.ok(current.get('note-1002435').content.includes('大雪山'));
  assert.match(current.get('note-1002434').content,/標高1200m.*5～8月/);
  assert.match(current.get('note-1002451').content,/1000m前後/);
  assert.equal(current.get('note-200797').content, '12～1月');
  assert.match(current.get('note-1002504').content, /上高地岳沢で1959年7月に採れた1♂.*浙江省、陝西省/);
  assert.match(current.get('note-1001706').content,/山地から亜高山帯では/);
  assert.match(current.get('note-1005437').content,/11月中旬まで/);
  assert.equal(current.get('note-1002601').content, '4～10月');
  assert.match(current.get('note-1002509').content, /蛹で通常2回、ときとして3回越冬/);
  assert.equal(current.get('note-1001349').content,'北海道では5～7月、本州では5～6月');
  assert.match(current.get('note-1005450').content, /飼育・羽化させた標本.*石垣島の1♀.*周年経過/);
  assert.equal(current.get('note-1001750').content,'3月、7～8月');
  assert.match(current.get('note-1005451').content, /1983年に奄美大島で採集された雌1頭/);
  // A lone captured female and captive records are not a recurring wild flight season.
  assert.equal(current.get('note-1001757').content,'兵庫県では6月に雌1頭が採集されている。');
  assert.deepEqual(parseInsectDetailSeason([current.get('note-1001757').content]).months,[]);
  assert.match(current.get('note-1003720').content, /5月に幼虫から飼育/);
  assert.deepEqual(parseInsectDetailSeason([current.get('note-200773').content]).months,[4,5,7,8]);
  assert.equal(current.get('note-200777').content,'関東地方周辺では4～10月');
  assert.deepEqual(current.get('note-200775'), previous.get('note-200775'));
  for (const [id, from, to, page, fact] of [
    ['note-1005442', 'species-4294', 'species-4295', '287', '春と夏に得られる'],
    ['note-1002215', 'species-3687', 'species-3688', '162', '黄色み'],
    ['note-1001309', 'species-3902', 'species-3903', '207', '八重山諸島では1〜12月'],
    ['note-1002435-adult-season', 'species-4178', 'species-4177', '264', '高山帯では7月下旬〜8月中旬'],
    ['note-1001316', 'species-4071', 'species-4072', '244', '灯火採集で普通'],
    ['note-1001296', 'species-3774', 'species-3776', '181', '7～8月の年2化と推定'],
  ]) {
    assert.equal(previous.get(id).insect_id, from);
    assert.equal(current.get(id).insect_id, to);
    assert.equal(current.get(id).page, page);
    assert.ok(current.get(id).content.includes(fact));
  }
  assert.match(current.get('note-1002395-adult-season').content, /丘陵部では3月中旬/);
  assert.doesNotMatch(current.get('note-1002395-adult-season').content, /4月上旬/);
  assert.match(current.get('note-1005426').content, /4月上旬/);
  assert.equal(current.get('note-1001682').content, '5月と11月');
  assert.match(current.get('note-1005431').content, /針葉樹林帯をぬけた/);
  assert.match(current.get('note-1001616').content, /6月までに土中で蛹化.*越夏、越冬/);
  assert.equal(current.get('note-1002290').content, '6～8月');
  assert.match(current.get('note-1002291').content, /5月下旬～6月上旬に得られた幼虫/);
  assert.match(current.get('note-1002255').content, /11月上旬～下旬/);
  assert.match(current.get('note-1005398').content, /3月上旬と7月下旬/);
});

test('December projection authenticates the four later source-role notes without weakening historical checks', () => {
  const ids = [
    'note-aphid-prey-901797-901798',
    'note-aphid-prey-morimoto1993-1039',
    'note-aphid-prey-hattori2022-1039',
    'note-adult-habitat-901946',
  ];
  const snapshot = structuredClone(current);
  const previous = notesBeforeDecemberRecheck(current);
  for (const id of ids) {
    const row = current.get(id);
    assert.ok(row, id);
    assert.ok(!previous.has(id), id);
    const missing = new Map(current);
    missing.delete(id);
    assert.throws(() => notesBeforeDecemberRecheck(missing), /Missing source role note/);
    for (const key of ['record_id', 'insect_id', 'note_type', 'content', 'reference', 'page', 'year']) {
      const changed = new Map(current);
      changed.set(id, { ...row, [key]: row[key] + '改' });
      assert.throws(() => notesBeforeDecemberRecheck(changed), /source role notes population mismatch/, id + ':' + key);
    }
  }
  const extra = new Map(current);
  const unexpected = 'note-unreviewed-source-role-fixture';
  extra.set(unexpected, { ...current.get(ids[0]), record_id: unexpected });
  assert.throws(() => notesBeforeDecemberRecheck(extra), /population mismatch/);
  assert.deepEqual(current, snapshot);
});
