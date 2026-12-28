import revisions from '../../normalized_data/general_note_display_revisions.json' with { type: 'json' };
import { matchingMothDisplays } from './recheckedMothNotes.js';

const sourceFields = ['insect_id', 'note_type', 'content', 'reference', 'page', 'year'];
const eutetraphaSubspecies = new Map([
  ['note-kamikiri-comprehensive-3f213a098e4ac0', 'species-22988'],
  ['note-kamikiri-comprehensive-5fd0cba53f0e36', 'species-22989'],
]);
const eutetraphaAccount = '成虫は広葉樹の伐採木や衰弱木に集まり、オヒョウ、シナノキ、トチノキなどの生葉の葉柄や葉脈を後食する。灯火にも飛来する。幼虫は樹皮下と辺材部を食べる。';

// 保存済みの監査行は原文で保持し、公開出力に原ページの再照合と区分の修正を適用する。
export function projectInsectNotes(rows) {
  const display = matchingMothDisplays(rows);
  return rows.flatMap((row) => {
    const id = row?.record_id;
    // 654頁の成虫の後食は両亜種の記述に先立つ種の解説にのみある。
    if (eutetraphaSubspecies.has(id) && eutetraphaSubspecies.get(id) === row.insect_id &&
        row.note_type === '生態情報' && row.reference === '日本産カミキリムシ' &&
        row.page === '654' && row.year === '2007' && row.content === eutetraphaAccount) {
      return [{ ...row, content: 'ハンノアオカミキリ（亜種の区別なし）の記録。' + row.content }];
    }
    if (display.has(id)) return display.get(id);
    if (!Object.hasOwn(revisions, id)) return [row];

    const [expected, replacement] = revisions[id];
    if (!sourceFields.every((field, i) => (row[field] || '') === expected[i])) return [row];

    return replacement.map(([recordId, ...values]) => ({
      ...row,
      record_id: recordId,
      ...Object.fromEntries(sourceFields.map((field, i) => [field, values[i]])),
    }));
  });
}
