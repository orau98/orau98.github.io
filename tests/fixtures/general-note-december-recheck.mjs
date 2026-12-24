import assert from 'node:assert/strict';
import {projectText5Map} from '../helpers/standard-moth-note-text5-successor.mjs';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import Papa from 'papaparse';
import { notesBeforeSourceRoleCorrections, notesBeforeSupplement } from '../../scripts/lib/decemberNoteHistory.mjs';
import { notesBeforeSugi } from '../../scripts/lib/sugi1987.mjs';

// This is a chronological test fixture, not a production migration or a new
// source of truth. Validate the December state before replaying July/November.
// Keep the older ledger and its population SHA intact.
const LEDGER_SHA = 'f7ff6b9ae16794b24a237278c0e800e64f6781bb1501ee47f796d3a7a7515600';
const BEFORE_SHA = 'fc318457081ee7c11f6e91b8731e6402a58db409cddbf9a55804c2b9dc940d6f';
const AFTER_SHA = '5ece5f3fe1934f9017a80f4ddf654fb28dbe3d69521a85c79366fdfb8424a5a3';
const PDF_SHA = new Map([
  ['日本産蛾類標準図鑑1', 'a1da23dc00aa23fedef36a31e046018744f3d5e648912c2267943cfc967f0450'],
  ['日本産蛾類標準図鑑2', 'c52627cf14bb7005ed9991e787e8486a4cea565a88aa33dd631fa56e0bf18f1e'],
  ['日本産蛾類標準図鑑3', '0986711dfc03d98d6d64ef5a9ef468fed776e645ec0df383b6efa016d2225033'],
]);
const ledger = fs.readFileSync(new URL(
  '../../data/source_audits/general-note-original-recheck-2026-12-15.csv', import.meta.url,
));
const sha = value => createHash('sha256').update(value).digest('hex');
const encode = row => JSON.stringify(row, Object.keys(row).sort());
const population = notes => sha([...notes.keys()].sort().map(key => encode(notes.get(key))).join('\n'));

export function notesBeforeDecemberRecheck(current, raw = ledger) {
  assert.equal(sha(raw), LEDGER_SHA, 'December source ledger changed');
  const notes = notesBeforeSupplement(notesBeforeSugi(notesBeforeSourceRoleCorrections(projectText5Map(current))));
  const parsed = Papa.parse(raw.toString('utf8'), { header: true, skipEmptyLines: true });
  assert.deepEqual(parsed.errors, []);
  assert.equal(parsed.data.length, 4664);
  assert.equal(notes.size, 8483);
  const previous = new Map(notes);
  const seen = new Set();
  let changed = 0;
  let reassigned = 0;
  for (const entry of parsed.data) {
    const id = entry.row_id;
    assert.ok(id && !seen.has(id), id);
    seen.add(id);
    assert.equal(entry.table, 'general_notes', id);
    assert.equal(entry.source_commit, 'c0b288eff780efa42cc3eec53e08b826819f43da', id);
    assert.equal(entry.status, 'original_image_verified', id);
    assert.ok(PDF_SHA.has(entry.source) && PDF_SHA.get(entry.source) === entry.source_sha256, id);
    assert.ok(entry.printed_page && entry.pdf_page && entry.locator && entry.reason, id);
    const now = notes.get(id);
    assert.ok(now, id);
    const prior = {
      record_id: id, insect_id: entry.insect_id, note_type: entry.field,
      content: entry.before, reference: entry.source, page: entry.old_page, year: now.year,
    };
    assert.equal(sha(encode(prior)), entry.row_sha256, id);
    const expected = { ...prior, insect_id: entry.new_insect_id, content: entry.after, page: entry.new_page };
    assert.deepEqual(now, expected, id);
    const moved = expected.insect_id !== prior.insect_id;
    assert.equal(entry.scope, moved ? 'full_note_with_insect_id_change' : 'full_note', id);
    const revised = moved || expected.content !== prior.content || expected.page !== prior.page;
    assert.equal(entry.decision, revised ? 'correct' : 'retain', id);
    if (moved) reassigned += 1;
    if (revised) changed += 1;
    previous.set(id, prior);
  }
  assert.equal(changed, 1714);
  assert.equal(reassigned, 18);
  assert.equal(population(notes), AFTER_SHA, 'December output population mismatch');
  assert.equal(population(previous), BEFORE_SHA, 'Pre-December population mismatch');
  return previous;
}
