import revisions from '../../normalized_data/general_note_display_revisions.json' with { type: 'json' };
import boundarySuccessors from '../../normalized_data/c_boundary16_display_successors.json' with { type: 'json' };
import methodSuccessors from '../../normalized_data/c_methodscope21_display_successors.json' with { type: 'json' };
import { matchingMothDisplays } from './recheckedMothNotes.js';

const sourceFields = ['insect_id', 'note_type', 'content', 'reference', 'page', 'year'];

// 保存済みの監査行は原文で保持し、公開出力に原ページの再照合と区分の修正を適用する。
export function projectInsectNotes(rows) {
  const display = matchingMothDisplays(rows);
  return rows.flatMap((row) => {
    const id = row?.record_id;
    if (display.has(id)) return display.get(id);
    if (!Object.hasOwn(revisions, id)) return [row];

    // Retain the historical exact display projection, selecting only an authenticated
    // successor row when the later printed-page and source-scope changes match.
    const candidates = [revisions[id], boundarySuccessors[id], methodSuccessors[id]].filter(Boolean);
    const matched = candidates.find(([expected]) => sourceFields.every((field, i) => (row[field] || '') === expected[i]));
    if (!matched) return [row];
    const [, replacement] = matched;

    return replacement.map(([recordId, ...values]) => ({
      ...row,
      record_id: recordId,
      ...Object.fromEntries(sourceFields.map((field, i) => [field, values[i]])),
    }));
  });
}
