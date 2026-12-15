import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import Papa from 'papaparse';
import { collectGeneralNoteIssues } from './generalNoteQuality.mjs';

const SHA256 = '2d43d946c5df4bd6308e86f583753efc55ebffa1f5d470044c820e2cec599f9e';
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');

function readReview(root) {
  const raw = fs.readFileSync(path.join(root, 'data/source_audits/winter-note-recheck-2026-12-15.json'));
  if (sha(raw) !== SHA256) throw new Error('Winter-note recheck SHA-256 mismatch');
  return JSON.parse(raw.toString('utf8'));
}
const hashNote = (row) => sha(JSON.stringify(row, Object.keys(row).sort()));

// Gate all 46 reviewed rows, including the 18 geometrid notes which have a
// separate historical migration. An old snapshot is never a release target.
export function verifyWinterNoteRows(root, notes) {
  const { ecology, emergence, geometrid } = readReview(root);
  const edits = new Map([...ecology, ...emergence, ...geometrid].map((row) => [row.record_id, row]));
  const seen = new Set();
  for (const row of notes) {
    const edit = edits.get(row.record_id);
    if (!edit) continue;
    if (seen.has(row.record_id) || hashNote(row) !== edit.after_sha256) {
      throw new Error('Winter-note identity or field drift: ' + row.record_id);
    }
    seen.add(row.record_id);
  }
  if (seen.size !== edits.size) throw new Error('Missing reviewed winter note');
}

// Keep the immutable July source ledgers intact. A migration can replay a
// historical input, or recognise the entire reviewed subset (never a mixture).
// Release validation, which omits replayCsv, always requires the revised values.
export function winterNoteRecheck(root, scope, audits, replayCsv = null) {
  const review = readReview(root);
  const edits = new Map(review[scope].map((edit) => [edit.record_id, edit]));
  const geometrid = scope === 'geometrid';
  const pageKey = geometrid ? 'approved_page' : 'printed_page';
  if (replayCsv !== null) {
    const notes = Papa.parse(replayCsv, { header: true, skipEmptyLines: true });
    if (notes.errors.length) throw new Error('Malformed winter-note input: ' + notes.errors[0].message);
    const seen = new Set();
    for (const row of notes.data) {
      const next = edits.get(row.record_id);
      if (!next || row.content !== next.content || row.page !== next.page) continue;
      if (seen.has(row.record_id) || hashNote(row) !== next.after_sha256) throw new Error('Invalid winter-note row: ' + row.record_id);
      seen.add(row.record_id);
    }
    if (seen.size === 0) return audits;
    if (seen.size !== edits.size) throw new Error('Incomplete winter-note recheck: ' + scope);
  }

  const applied = new Set();
  const result = audits.map((audit) => {
    const id = audit.record_id ?? 'note-' + audit.audit_id;
    const edit = edits.get(id);
    if (!edit) return audit;
    const previous = {
      content: audit.approved_content,
      insect_id: audit.insect_id,
      note_type: audit.note_type,
      page: audit[pageKey],
      record_id: id,
      reference: geometrid ? '日本の冬尺蛾' : audit.canonical_reference,
      year: '',
    };
    if (hashNote(previous) !== edit.before_sha256 || applied.has(id)) {
      throw new Error('Wrong prior winter-note approval: ' + id);
    }
    const issues = collectGeneralNoteIssues({ ...previous, content: edit.content, page: edit.page });
    if (issues.length) throw new Error('Invalid winter-note recheck: ' + id + ': ' + issues.join(', '));
    applied.add(id);
    return { ...audit, approved_content: edit.content, [pageKey]: edit.page };
  });
  if (applied.size !== edits.size) throw new Error('Missing winter-note approvals: ' + scope);
  return result;
}
