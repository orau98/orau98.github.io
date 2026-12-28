import { isDeepStrictEqual } from 'node:util';
import Papa from 'papaparse';

// 日本産蛾類標準図鑑1 p. 310 左段、ケブカチビナミシャク「寄主植物」。
// 原本画像照合 2026-12-28。10種の個別名や科別の部位は列挙されていない。
// 実際の公開データはCSV。以下は旧監査を再現するためだけの読み取り専用の差分。
const roseId = 'host-B1B7-20251121002628-0215';
const families = ['キンポウゲ科', 'ヤマモモ科', 'バラ科', 'ニレ科', 'ウルシ科', 'ウコギ科', 'トベラ科', 'キク科'];
const revisions = {
  hostplants: {
    header: 'record_id,insect_id,plant_name,plant_family,observation_type,plant_part,life_stage,reference,notes',
    before: ['host-B1B7-20251121002628-0215,species-4389,バラ科,,文献,花・蕾,,日本産蛾類標準図鑑1,'],
    after: families.map((name, i) => {
      const id = name === 'バラ科' ? roseId : 'host-jmsg1-4389-0' + (i + 1);
      return id + ',species-4389,' + name + ',,文献,,幼虫,日本産蛾類標準図鑑1 p. 310,';
    }),
  },
  general_notes: {
    header: 'record_id,insect_id,note_type,content,reference,page,year',
    before: [],
    after: ['note-jmsg1-4389-diet,species-4389,生態情報,幼虫は広食性で、主に花や蕾を食べる。寄主植物として8科10種が記録されている。,日本産蛾類標準図鑑1,310,'],
  },
};

const csv = lines => lines.map(line => line + '\r\n').join('');
const records = (header, lines) => Papa.parse(csv([header, ...lines]), {
  header: true, skipEmptyLines: true,
}).data;

// A partial edit must not count as a verified successor. The caller also checks
// the entire reconstructed table against the preceding journal audit digest.
export function projectEsakiiPriorRaw(input, table, matchesPrevious) {
  const patch = revisions[table];
  if (!patch) return input;
  const text = input.toString('utf8');
  const block = csv(patch.after);
  const at = text.indexOf(block);
  if (at < 0 || text[at - 1] !== '\n') return input;
  const prior = text.slice(0, at) + csv(patch.before) + text.slice(at + block.length);
  if (!matchesPrevious(prior)) return input;
  return Buffer.isBuffer(input) ? Buffer.from(prior) : prior;
}

export function projectEsakiiPriorRows(input, table, matchesPrevious) {
  const patch = revisions[table];
  if (!patch) return input;
  const after = records(patch.header, patch.after);
  const at = input.findIndex(row => row.record_id === after[0].record_id);
  if (at < 0 || !isDeepStrictEqual(input.slice(at, at + after.length), after)) return input;
  const prior = input.slice();
  prior.splice(at, after.length, ...records(patch.header, patch.before));
  return matchesPrevious(prior) ? prior : input;
}
