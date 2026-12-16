import test from 'node:test';
import assert from 'node:assert/strict';
import { hasContinuousEmergenceRange, parseEmergenceTime } from '../src/utils/emergenceTime.js';
import { getInsectSeasonMonths, getInsectSeasonText, parseInsectDetailSeason } from '../src/utils/insectDetailNotes.js';

test('地名の「秋」で出現時期を延長せず、掲載文と各地域の月・旬は残す', () => {
  for (const [place, record, months, periods] of [
    // アキヨシトガリエダシャク：日本産蛾類標準図鑑 1 p.197
    ['秋吉台', '秋吉台で6月下旬～7月中旬と8月上旬～9月中旬に採集されている。',
      [6, 7, 8, 9], [6.3, 7.1, 7.2, 8.1, 8.2, 8.3, 9.1, 9.2]],
    // ユキムカエフユシャク：日本の冬尺蛾 p.62
    ['秋ヶ瀬公園', '関東地方の山地や東北地方では11月下旬～12月上旬。埼玉県さいたま市の秋ヶ瀬公園では12月中・下旬。出現期間は短い。',
      [11, 12], [11.3, 12.1, 12.2, 12.3]],
    // サザナミフユナミシャク：同 p.69。関東と秋田の時期を区別。
    ['秋田', '関東周辺の平地では12月上旬~下旬。秋田では10月下旬~11月中旬。',
      [10, 11, 12], [10.3, 11.1, 11.2, 12.1, 12.2, 12.3]],
  ]) {
    const lite = { _detail: false, emergenceTime: record };
    const detailed = { generalNotes: [{ type: '出現時期', content: record }] };
    for (const insect of [lite, detailed]) {
      const text = getInsectSeasonText(insect);
      assert.equal(text, record, place);
      assert.deepEqual(getInsectSeasonMonths(insect), months, place);
      const season = parseInsectDetailSeason([text]);
      assert.deepEqual(season.periods.sort((a, b) => a - b), periods, place);
      assert.deepEqual(season.fuzzyPeriods, [], place);
    }
  }
});

test('同じ文の季節や別の採集記録から出現する月は落とさない', () => {
  for (const [text, months] of [
    ['秋吉台では秋に採集される。', [9, 10, 11]],
    ['秋田県では初秋に成虫が現れる。', [9, 10]],
    ['初秋に現れ、分布の北限は秋田県。', [9, 10]],
    ['秋ケ瀬公園では晩秋に見られる。', [10, 11]],
    ['秋が瀬公園では翌春に見られる。', [3, 4, 5]],
    ['秋、田では成虫を採集できる。', [9, 10, 11]],
    ['晩秋田では成虫を採集できる。', [10, 11]],
    ['秋に田畑で見られる。', [9, 10, 11]],
  ]) {
    assert.deepEqual(parseEmergenceTime(text).fuzzyMonths, months, text);
  }
  const season = parseInsectDetailSeason(['秋田では10月下旬～11月中旬。', '別の産地では9月中旬にも見られる。']);
  assert.deepEqual(season.periods.sort((a, b) => a - b), [9.2, 10.3, 11.1, 11.2]);
  assert.deepEqual(season.fuzzyPeriods, []);
  assert.deepEqual(parseEmergenceTime('6月', ['秋田市で採集']).fuzzyMonths, []);
  assert.equal(hasContinuousEmergenceRange('6月～秋田県では稀'), false);
  assert.equal(hasContinuousEmergenceRange('6月～秋'), true);
});
