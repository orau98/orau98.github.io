// 月だけの要約と、同じ出典の説明文が二重表示される場合を扱う。
// 原データは変えない。出典、明記された月・旬、範囲と列挙、グラフの期間が
// 一致する場合だけ、より詳しい文にまとめる。
const month = String.raw`(?:1[0-2]|[1-9])月(?:[上中下]旬|初め|末|頃)?`;
const dates = new RegExp(`(?<![0-9])${month}(?:[-、]${month})*`, 'gu');
const bare = new RegExp(`^${month}(?:[-、]${month})*$`, 'u');
const normalize = text => text.normalize('NFKC').replace(/[。\s]/g, '')
  .replace(/[〜～~–－−]/g, '-').replace(/から(?=\d)/g, '-')
  .replace(/(?:と|および|及び|[,・])(?=\d)/g, '、')
  .replace(/(\d)(?=-\d{1,2}月)/g, '$1月');

function sharedCitation(summary, detail) {
  if (summary.sources.size !== 1 || detail.sources.size !== 1 || summary.citations.size !== 1) return false;
  const [source] = summary.sources;
  const [citation] = summary.citations;
  return detail.sources.has(source) && (citation === source || detail.citations.has(citation));
}

export function removeRepeatedSeasonSummaries(records, parse) {
  if (records.size < 2) return;
  const detailed = [];
  const summaries = [];
  for (const [key, row] of records) {
    const text = normalize(row.text);
    if (bare.test(text)) {
      summaries.push({ key, row, text });
    } else if (/月/.test(text) && /成虫|発生|出現|羽化|採集|得られ|見られ|現れ|年[1-9]化/.test(text)) {
      const ranges = text.match(dates);
      if (ranges?.length === 1) detailed.push({ row, dates: ranges[0] });
    }
  }
  for (const { key, row, text } of summaries) {
    const matches = detailed.filter(d => d.dates === text && sharedCitation(row, d.row));
    if (matches.length !== 1) continue;
    const original = parse([row.text]);
    const other = parse([matches[0].row.text]);
    if (original.periods.length && original.periods.join() === other.periods.join()) records.delete(key);
  }
}
