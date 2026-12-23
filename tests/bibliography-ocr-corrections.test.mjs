import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { bibliography, getBibliographyEntry } from '../src/utils/bibliography.js';
import { getSourceLink } from '../src/utils/sourceLinks.js';

const expectedArticles = {
  'ga-tsushin-103-yamamoto-1979': { pages: '48' },
  'ga-tsushin-103-sugi-1979': { authors: ['宮田保'], pages: '37-39' },
  'ga-tsushin-108-iijima-1980': { pages: '127' },
  'ga-tsushin-114-togashi-1982': {
    title: '石川県産ガ類の食草 1', year: '1983', issue: '120', pages: '315-316',
  },
  'ga-tsushin-116-shimbo-1982': {
    title: '乗鞍岳高山帯の蛾 ならびに高山植物を食餌とする蛾の幼虫 (4)', pages: '250-255',
  },
  'ga-tsushin-121-togashi-1983': { title: '石川県産蛾類の食草 2', pages: '332-334' },
  'ga-tsushin-123-kita-1983': { pages: '371' },
  'ga-tsushin-126-gyotoku-1984': { title: 'クロモンシタバ幼虫の食樹と採集資料', authors: ['行徳直己'], pages: '7-8' },
  'ga-tsushin-128-nakamura-1984': {
    title: 'ケンモンキリガの食樹追加',
    pages: '34',
  },
  'ga-tsushin-137-togashi-1986': { title: '石川県産蛾類の食草 5', pages: '183-185' },
  'ga-tsushin-153-fujisawa-1989': { pages: '34-47' },
  'ga-tsushin-155-fujisawa-1989': { authors: ['藤沢勝利', '亀田満'], pages: '65-69' },
  'ga-tsushin-158-watanabe-1990': {
    title: 'ヒメカンアオイについていたワイギンモンウワバとビロードハマキの幼虫', pages: '139',
  },
  'ga-tsushin-169-sugi-1992a': { title: '台湾産 Melapia の一種', pages: '330' },
  'ga-tsushin-171-sugi-1992': { pages: '381' },
  'ga-tsushin-174-nakamura-1993': { title: '針葉樹の葉に潜るコハモグリガの幼生期', pages: '426-429' },
  'ga-tsushin-192-mitamura-1997': { pages: '279' },
  'ga-tsushin-193-tominaga-1997': { pages: '298' },
  'ga-tsushin-197-sasaki-1998': {
    title: '日本産 Kitanola マダライラガ属の再検討と2新種の記載', issue: '200', pages: '417-423',
  },
  'ga-tsushin-200-tanahara-e-1998': { authors: ['棚原功'], pages: '430-432' },
  'ga-tsushin-202a-tominaga-1999': { pages: '20' },
  'sayabane-1-栗原隆-2011': {
    title: '【短報】ツヤナガタマムシの寄主植物の記録',
    authors: ['栗原隆', '福富宏和'], pages: '26-27',
  },
  'sayabane-1-福富宏和-2011': {
    title: '【短報】日本におけるツマキナガタマムシの寄主植物および西表島からの記録',
    authors: ['福富宏和', '栗原隆'], pages: '27',
  },
  'japanese-journal-entomology-61-2-teramoto-1993': {
    title: 'Immature Stages of a Stictopterine Moth, Lophoptera hayesi (Lepidoptera, Noctuidae)',
    authors: ['Teramoto, N.'], year: '1993', volume: '61', issue: '2', pages: '197-202',
  },
};

test('OCR audit corrections remain reflected in bibliography metadata', () => {
  const byKey = new Map(bibliography.map((entry) => [entry.key, entry]));

  for (const [key, expected] of Object.entries(expectedArticles)) {
    const entry = byKey.get(key);
    assert.ok(entry, `missing bibliography entry: ${key}`);
    for (const [field, value] of Object.entries(expected)) {
      assert.deepEqual(entry[field], value, `${key}.${field}`);
    }
  }
});

test('食草の記事を著者と年が共通する別号へ割り当てない', () => {
  for (const [reference, issue] of [
    ['富樫一次 (1982)', '115'],
    ['富樫一次 (1983) 蛾類通信120:315-316', '120'],
    ['富樫一次 (1983) 蛾類通信121:332-334', '121'],
    ['中村正直・工藤広悦・内藤孝之助 (1996) 蛾類通信188号', '188'],
    ['中村正直 (1996)', '191'],
  ]) {
    assert.equal(getBibliographyEntry(reference)?.issue, issue);
    assert.ok(getSourceLink(reference).includes(`jhj${issue}.pdf`));
  }
  assert.equal(getBibliographyEntry('富樫一次 (1983)'), null);
  assert.deepEqual(getBibliographyEntry('中村正直 (1996)').authors, ['中村正直']);
});

test('confirmed duplicate bibliography keys stay removed', () => {
  const keys = new Set(bibliography.map((entry) => entry.key));
  assert.equal(keys.has('nihon-no-kiriga'), false);
  assert.equal(keys.has('sayabane-10-鈴木亙-2013-p12'), false);
});

test('Lophoptera hayesi uses the 1993 primary paper and resolves its source link', () => {
  const hostplants = fs.readFileSync(new URL('../normalized_data/hostplants.csv', import.meta.url), 'utf8');
  const row = hostplants.split(/\r?\n/).find((line) => line.startsWith('hostplant-913386,'));

  assert.ok(row);
  assert.match(row, /,寺本憲之 \(1993\),/);
  assert.doesNotMatch(row, /寺本憲之 \(1994\)/);
  assert.equal(getSourceLink('寺本憲之 (1993)'), 'https://dl.ndl.go.jp/view/prepareDownload?itemId=info%3Andljp%2Fpid%2F10654502#page=1');
});

test('日本初記録と新種記載は同じ蛾類通信301号でも異なる出典に解決する', () => {
  const file = new URL('../normalized_data/general_notes.csv', import.meta.url);
  const rows = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  const getRef = suffix => rows.find(line => line.startsWith(`note-literature-20261201-${suffix},`))
    .split(',').at(-3);
  assert.equal(getRef('002'), 'kishida-2022-kunugia-hiratsuboi');
  assert.equal(getRef('006'), 'sohn-2022-paralypusa-chinensis');
  const entry = getBibliographyEntry(getRef('006'));
  assert.deepEqual(entry.authors, ['Jae-Cheon Sohn']);
  assert.equal(entry.pages, '13-14');
  assert.match(getSourceLink(getRef('006')), /jhj301\.pdf#page=13$/);
  assert.match(getSourceLink(getRef('002')), /jhj301\.pdf#page=1$/);
});

test('蛾類通信の本文見出しと既存の旧表題・号付き参照の両方を引ける', () => {
  const titles = [
    ['石川県産蛾類の食草 1', '石川県産ガ類の食草 1', 120, 3],
    ['オレクギリンガの営巣', 'オレクギリンガの営繭', 139, 8],
    ['Eupoecilia yubariana Razowski, 2005 キタホソハマキ（新称）の日本からの追加記録', 'Eupoecilia yubariana Razowski キタホソハマキ（和名新称）の日本からの追加記録について', 300, 26],
  ];
  for (const [alias, title, issue, page] of titles) {
    const entry = getBibliographyEntry(alias);
    assert.equal(entry.title, title);
    assert.equal(getBibliographyEntry(title), entry);
    assert.ok(getSourceLink(alias).endsWith(`jhj${issue}.pdf#page=${page}`));
  }
  assert.match(getSourceLink('西尾規孝 (1986) 蛾類通信139号'), /jhj139\.pdf#page=8$/);
  assert.match(getSourceLink('渡辺一雄 (1990) 蛾類通信158号'), /jhj158\.pdf#page=11$/);
  assert.match(getSourceLink('ga-tsushin-303-eda-2022a'), /jhj303\.pdf#page=1$/);
});

test('1984年の小木・行徳の食草18件を掲載号・記事・PDF先頭頁で区別する', () => {
  const csv = fs.readFileSync(new URL('../normalized_data/hostplants.csv', import.meta.url), 'utf8');
  assert.equal(fs.readFileSync(new URL('../public/hostplants.csv', import.meta.url), 'utf8'), csv);
  const lines = new Map(csv.split(/\r?\n/).map(line => [line.split(',', 1)[0], line]));
  const cases = [
    ['小木広行', 125, '393-394', 1, 'ウスアオヨトウの幼虫と食草', [913229]],
    ['小木広行', 125, '399', 7, 'カギモンヤガの食草と幼虫', [905901, 907312]],
    ['小木広行', 125, '406', 14, 'ビロードコヤガの幼虫と食草', ['host-ok23-20260711-0003']],
    ['小木広行', 126, '1', 1, 'シラクモアツバの食草と幼虫', [905903]],
    ['行徳直己', 126, '2-3', 2, 'マルバネキシタケンモンの食樹と採集資料', [905904]],
    // 126号の目次・実紙面は7–8頁。英文見出しの8–9頁と異なり、9頁は別著者の別報。
    ['行徳直己', 126, '7-8', 7, 'クロモンシタバ幼虫の食樹と採集資料', [905905]],
    ['小木広行', 128, '44-45', 12, 'オオシラホシヨトウおよびオオチャイロヨトウの幼虫と食草',
      [905968, 913291, 913292, 913293, 913294, 913295, 913296, 913297, 913298, 913299, 913300]],
  ];
  for (const [author, issue, pages, pdfPage, title, ids] of cases) {
    const reference = `${author} (1984) 蛾類通信${issue}:${pages}`;
    const entry = getBibliographyEntry(reference);
    assert.equal(entry?.title, title);
    assert.deepEqual(entry.authors, [author]);
    assert.equal(entry.issue, String(issue));
    assert.equal(entry.pages, pages);
    assert.equal(getSourceLink(reference), `https://publ.moth.jp/tsushin/101-150/jhj${issue}.pdf#page=${pdfPage}`);
    for (const id of ids) {
      const key = typeof id === 'number' ? `hostplant-${id}` : id;
      assert.ok(lines.get(key)?.includes(`,${reference},`), key);
    }
  }
  for (const author of ['小木広行', '行徳直己', '行徳直巳']) {
    assert.equal(getBibliographyEntry(`${author} (1984)`), null);
  }
});
