import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEmergenceTime, hasEmergencePeriods, shouldAnalyzeEmergenceHint } from '../src/utils/emergenceTime.js';
import { getInsectSeasonMonths, parseInsectDetailSeason } from '../src/utils/insectDetailNotes.js';

// 一覧の月フィルターが使う月
const filterMonths = (emergenceTime) => getInsectSeasonMonths({ _detail: false, emergenceTime });

test('extracted emergence parser preserves empty, full-year and year-spanning periods', () => {
  assert.equal(hasEmergencePeriods('不明'), false);
  assert.deepEqual(parseEmergenceTime('周年').months, [1,2,3,4,5,6,7,8,9,10,11,12]);
  assert.deepEqual(parseEmergenceTime('10-12、1-5月').months, [1,2,3,4,5,10,11,12]);
  assert.equal(hasEmergencePeriods('5月上旬'), true);
  assert.equal(shouldAnalyzeEmergenceHint('成虫は春に出現'), true);
  assert.equal(shouldAnalyzeEmergenceHint('食草はアデク'), false);
});

const winterMonths = [1, 2, 3, 11, 12];

test('both published accounts for チャマダラキリガ give the same five-month span', () => {
  for (const text of [
    '年1化。11月頃に羽化し、翌年3月頃まで見られる。',
    '11月羽化〜翌年3月',
    '11月頃に羽化し、3月頃まで見られる。',
  ]) {
    const result = parseEmergenceTime(text);
    assert.deepEqual(result.months, winterMonths, text);
    assert.deepEqual(filterMonths(text), winterMonths, text);
    assert.equal(result.periods.length, 15, text);
  }
  assert.deepEqual(filterMonths('11-3'), winterMonths);
});

test('explicit ranges handle alternative months, year rollover, and month parts', () => {
  const monthCases = [
    ['10〜11月に羽化し、成虫で越冬して翌年4〜5月頃まで見られる。', [1, 2, 3, 4, 5, 10, 11, 12]],
    ['9月下旬〜越冬後の翌年5月', [1, 2, 3, 4, 5, 9, 10, 11, 12]],
    ['11月羽化〜暖地では翌年2月', [1, 2, 11, 12]],
    ['成虫は8月下旬よりあらわれ、10月まで見られる。', [8, 9, 10]],
    ['2月～翌1月', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]],
    ['8月から10月にかけて', [8, 9, 10]],
    ['年2化．6～9月に出現する。', [6, 7, 8, 9]],
  ];
  for (const [text, months] of monthCases) {
    assert.deepEqual(parseEmergenceTime(text).months, months, text);
  }
  const partCases = [
    ['１１月下旬から翌年１月中旬まで', [1.1, 1.2, 11.3, 12.1, 12.2, 12.3]],
    ['十一月下旬〜翌一月上旬', [1.1, 11.3, 12.1, 12.2, 12.3]],
    ['5月上旬から5月中旬まで、8月中旬にも見られる。', [5.1, 5.2, 8.2]],
    ['5月末～6月初旬', [5.3, 6.1]],
    ['8月中下旬から9月上旬', [8.2, 8.3, 9.1]],
    ['5月中～下旬', [5.2, 5.3]],
  ];
  for (const [text, periods] of partCases) {
    assert.deepEqual(parseEmergenceTime(text).periods, periods, text);
  }
});

test('periods remain separate across localities and independent observations', () => {
  const cases = [
    ['平地では4月から6月まで、山地では8月から10月までに見られる。', [4, 5, 6, 8, 9, 10]],
    ['平地では4月から発生し、山地では7月まで見られる。', [4, 7]],
    ['11月に羽化し、越冬個体は翌年3月にも得られる', [3, 11]],
    ['5〜6月と8〜9月', [5, 6, 8, 9]],
    ['6月から9月頃まで見られるが、周年経過は不明', [6, 7, 8, 9]],
    ['4月、10月（周年発生の可能性あり）', [4, 10]],
    ['5月〜7月には見られない', []],
    ['1月〜13月', []],
    ['5月下旬〜5月上旬', []],
    ['11月羽化〜未解決の区切り翌年3月', []],
  ];
  for (const [text, months] of cases) {
    assert.deepEqual(parseEmergenceTime(text).months, months, text);
  }
});

test('lists with a shared month unit retain every month in the chart and filter', () => {
  const cases = [
    ['6、7月', [6, 7]],
    ['6，9，12月', [6, 9, 12]],
    ['石垣島で4、5月に、西表島では12月', [4, 5, 12]],
    ['沖縄島で7-8、10、12月', [7, 8, 10, 12]],
    ['5・7〜9月', [5, 7, 8, 9]],
    ['年2、5月及び7～8月に出現する。', [5, 7, 8]],
    ['6、7月には見られない', []],
  ];
  for (const [text, months] of cases) {
    assert.deepEqual(filterMonths(text), months, text);
    assert.deepEqual(parseInsectDetailSeason([text]).months, months, text);
  }
});

test('specific peak days do not extend the reported adult season', () => {
  const cases = [
    ['関東地方では11月中旬から12月上旬。ピークは11月20日前後。', [11.2, 11.3, 12.1]],
    ['平地では12月中旬〜1月下旬。ピークは12月20日過ぎ。', [1.1, 1.2, 1.3, 12.2, 12.3]],
    ['ピークは2月10日前後、山地では3月中旬〜4月上旬。', [3.2, 3.3, 4.1]],
  ];
  for (const [text, periods] of cases) {
    assert.deepEqual(parseInsectDetailSeason([text]).periods, periods, text);
  }
});

test('a numeric start and a seasonal end retain the intervening months', () => {
  const autumn = parseInsectDetailSeason(['本州では4月から秋まで見られる。']);
  assert.deepEqual(autumn.months, [4, 5, 6, 7, 8]);
  assert.deepEqual(autumn.fuzzyMonths, [9, 10, 11]);

  const lateAutumn = parseInsectDetailSeason(['成虫は3月頃から晩秋まで見られる。']);
  assert.deepEqual(lateAutumn.months, [3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual(lateAutumn.fuzzyMonths, [10, 11]);

  assert.deepEqual(parseInsectDetailSeason(['9月下旬から秋まで見られる。']).periods, [9.3]);
  assert.deepEqual(parseInsectDetailSeason(['4月に出現する。秋にも記録がある。']).months, [4]);
});

test('specific seasons stay distinct without masking a separate broad season', () => {
  const twoBroods = parseInsectDetailSeason(['年2回、初夏と初秋に発生する。']);
  assert.deepEqual(twoBroods.months, []);
  assert.deepEqual(twoBroods.fuzzyMonths, [5, 6, 9, 10]);

  const regional = parseInsectDetailSeason(['本州では初夏に、九州では夏に発生する。']);
  assert.deepEqual(regional.fuzzyMonths, [5, 6, 7, 8]);
});

test('subsequent spring observations do not imply continuous winter records', () => {
  for (const text of ['10月に出現し、成虫で越冬するので翌春にも得られる。', '10月に出現し翌春にも見られる。']) {
    const chart = parseEmergenceTime(text);
    assert.deepEqual(chart.months, [10]);
    assert.deepEqual(chart.fuzzyMonths, [3, 4, 5]);
    assert.equal(chart.periods.length, 3);
    assert.equal(chart.fuzzyPeriods.length, 9);
  }
  for (const text of ['10月〜翌春', '10月から翌年の春にかけて見られる。', '10月に出現し、成虫で越冬して翌春まで見られる。']) {
    const chart = parseInsectDetailSeason([text]);
    assert.deepEqual(chart.months, [1, 2, 10, 11, 12], text);
    assert.deepEqual(chart.fuzzyMonths, [3, 4, 5], text);
  }
  const negative = parseEmergenceTime('10月に出現する。11月以降は記録がない。翌春には得られない。');
  assert.deepEqual(negative.months, [10]);
  assert.deepEqual(negative.fuzzyMonths, []);
});

test('an excluded season never supplies an affirmative adult observation', () => {
  const chart = parseEmergenceTime('盛夏を除き通年成虫を見られる。');
  assert.deepEqual(chart.months, []);
  assert.deepEqual(chart.fuzzyMonths, [1, 2, 3, 4, 5, 6, 9, 10, 11, 12]);
  assert.deepEqual(parseEmergenceTime('暖地では盛夏に夏眠する。').fuzzyMonths, []);
});

test('a quoted migrant-form name does not plot the season mentioned only in its name', () => {
  // 『日本原色アブラムシ図鑑』p.440 No.214; the form is called
  // 「春の移住虫」 but the observed emergence is explicitly in July.
  const observation = '「春の移住虫」と呼ばれる有翅形は7月に出現する。';
  assert.deepEqual(parseEmergenceTime(observation).months, [7]);
  assert.deepEqual(parseEmergenceTime(observation).fuzzyMonths, []);
  assert.deepEqual(parseInsectDetailSeason([observation]).months, [7]);
  const fall = parseEmergenceTime('秋に「秋の移住虫」と呼ばれる有翅形が出現する。');
  assert.deepEqual(fall.fuzzyMonths, [9, 10, 11]);
  assert.deepEqual(parseEmergenceTime('春に成虫が出現する。').fuzzyMonths, [3, 4, 5]);
});

test('a high-altitude end date explicitly given as a limit closes the whole emergence period', () => {
  // 『日本の冬夜蛾』pp.56–57 No.7. The July endpoint is qualified,
  // but it is still a stated endpoint (まで), not a distinct July emergence.
  const observation = '5月上旬頃から出現し、標高の高い場所では7月上旬頃まで見られる。';
  assert.deepEqual(parseEmergenceTime(observation).months, [5, 6, 7]);
  assert.deepEqual(parseInsectDetailSeason([observation]).periods, [5.1, 5.2, 5.3, 6.1, 6.2, 6.3, 7.1]);
  const points = parseEmergenceTime('5月上旬頃から出現し、標高の高い場所では7月上旬頃に見られる。');
  assert.deepEqual(points.months, [5, 7]);
});
