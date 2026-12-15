import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import Papa from 'papaparse';

// These ledgers describe disjoint rechecks after the 4,664-note moth pass.
// Never replay their historical values into current data. The earlier
// snapshot is only for validating older, still-binding source decisions.
const batches = new Map([
  ['kam-1066', ['b4e521dd56671bac6181c5dffabd4d5422274025cf0b6fa0bd68a81cf078de6d', 1066, 152, 13]],
  ['hama779', ['cc586203605c3b5bfd3f83ada40a694e5c256cf15b820fe39a963b18e13522c2', 779, 41, 4]],
  ['jhj15', ['39367f1afb81e5018ca42b319ddf13ef864bca21d93fc4b45c0b36488c9db1e4', 15, 1, 0]],
  ['tama404', ['6ccf968a68afb75ed17a8cd7e888dbb1f1969c2fdd62b589f0b527af28e602b6', 404, 63, 1]],
  ['winter256', ['163448842c7461c38c6a78fa2a36194aa1198e5bdcfa82659a95907c986c93e1', 256, 46, 1]],
  ['kiku25', ['25ca6987b59089d25672cc3e1b7d8dd35963b6f163e9eb75a9090019d25f0f28', 25, 25, 0]],
  ['pn32', ['af0f33f866a90be9932d1f4a07cd50ab006c3c078103262ed5e5a937bc272c9c', 32, 3, 0]],
  ['aph242', ['b6a7daf3ecd98b66612fcebe32e164d2f9913e7ed20843c44dff74d02f19d260', 242, 49, 9]],
  ['sy27', ['8b9ba654af799ee688bf738c40c6868916792bfab43dec00375513efe306d10b', 27, 21, 1]],
  ['px23', ['8733417dbd1a1988ff0ec0ebc9a58feeb2d24858171df3fe250d839c7a59746d', 23, 4, 0]],
  ['j22', ['0e6518e7c5af39fa12806b91152f43f7b0abd9afca181dcef4b3391d4b5f276a', 22, 1, 0]],
]);
const sha = value => createHash('sha256').update(value).digest('hex');
const encode = row => JSON.stringify(row, Object.keys(row).sort());
const population = notes => sha([...notes.keys()].sort().map(key => encode(notes.get(key))).join('\n'));
const checkFile = (label, raw) => {
  const [hash, count] = batches.get(label);
  assert.equal(sha(raw), hash, label + ' recheck ledger changed');
  const parsed = Papa.parse(raw.toString('utf8'), { header: true, skipEmptyLines: true });
  assert.deepEqual(parsed.errors, []);
  assert.equal(parsed.data.length, count);
  return parsed.data;
};
const loadBatch = label => checkFile(label, fs.readFileSync(
  new URL('../../data/source_audits/december-2026-12-15-' + label + '.csv', import.meta.url),
));

function verifyBatch(label, entries, notes) {
  const [, size, changed, held] = batches.get(label);
  const prior = new Map();
  const approved = new Map();
  let corrections = 0;
  let holds = 0;
  for (const entry of entries) {
    const id = entry.row_id;
    assert.ok(id && !prior.has(id), id);
    assert.equal(entry.table, 'general_notes', id);
    assert.equal(entry.source_commit, 'c0b288eff780efa42cc3eec53e08b826819f43da', id);
    assert.equal(entry.insect_id, entry.new_insect_id, id);
    assert.ok(entry.printed_page && entry.pdf_page && entry.locator && entry.reason && entry.source_sha256, id);
    const current = notes.get(id);
    assert.ok(current, id);
    // This single journal citation repair is not a change to the note body.
    const citation = entry.field === 'reference';
    assert.equal(citation, id === 'note-literature-20261201-006', id);
    if (citation) assert.equal(entry.before, entry.source, id);
    const before = {
      record_id: id, insect_id: entry.insect_id, note_type: citation ? current.note_type : entry.field,
      content: citation ? current.content : entry.before, reference: entry.source,
      page: entry.old_page, year: current.year,
    };
    assert.equal(sha(encode(before)), entry.row_sha256, id);
    const after = { ...before, [citation ? 'reference' : 'content']: entry.after, page: entry.new_page };
    assert.deepEqual(current, after, id);
    const revised = encode(before) !== encode(after);
    if (entry.decision === 'hold') {
      assert.equal(entry.status, 'needs_review', id);
      assert.equal(revised, false, id);
      holds += 1;
    } else {
      const xml = entry.pdf_page === 'JATS XML';
      if (xml) {
        assert.ok(/^https:\/\/doi\.org\/10\./.test(entry.evidence_url), id);
        assert.ok(['original_xml_full_note', 'original_xml_plus_corroborating_image'].includes(entry.scope), id);
        if (entry.scope.endsWith('_image')) assert.match(entry.corroboration, /SHA256:[0-9a-f]{64}/, id);
      }
      assert.equal(entry.status, xml ? 'original_native_xml_verified' : 'original_image_verified', id);
      assert.equal(entry.decision, revised ? 'correct' : 'retain', id);
    }
    if (revised) corrections += 1;
    prior.set(id, before);
    approved.set(id, after);
  }
  assert.deepEqual([prior.size, corrections, holds], [size, changed, held], label);
  return { prior, approved };
}

export function notesBeforeSupplement(notes) {
  assert.equal(population(notes), '819c75f256ff7125432d683cf235c8e307eb6e2f342c0a0808ae6f2d7c131f1d',
    'December supplemental population mismatch');
  const previous = new Map(notes);
  const seen = new Set();
  for (const label of batches.keys()) {
    const { prior } = verifyBatch(label, loadBatch(label), notes);
    for (const [id, before] of prior) {
      assert.ok(!seen.has(id), id);
      seen.add(id);
      previous.set(id, before);
    }
  }
  assert.equal(seen.size, 2891);
  assert.equal(population(previous), '5ece5f3fe1934f9017a80f4ddf654fb28dbe3d69521a85c79366fdfb8424a5a3',
    'Pre-supplement population mismatch');
  return previous;
}

// This helper is also used by the July replayers. Accept the complete
// authenticated successor, or leave the original pending path untouched.
// A partial downstream recheck must never be overwritten by the old audit.
export function kamikiriNoteHistory(rows) {
  const entries = loadBatch('kam-1066');
  const ids = new Set(entries.map(row => row.row_id));
  const target = rows.filter(row => ids.has(row.record_id));
  const notes = new Map(target.map(row => [row.record_id, row]));
  assert.equal(notes.size, target.length, 'Duplicate kamikiri note ID');
  const fingerprint = population(notes);
  if (fingerprint === '0386f57cd375eba8445ca84b372bb4a6188ef93542c4c2d50c49be2188cf49cf') return null;
  if (notes.size < entries.length) {
    const revised = entries.some(entry => {
      const note = notes.get(entry.row_id);
      return note && entry.decision === 'correct' && note.content === entry.after && note.page === entry.new_page;
    });
    assert.ok(!revised, 'Incomplete December kamikiri population');
    return null;
  }
  assert.equal(fingerprint, '4836434cd21f8212805e709dd1bf67a81892245b27e18fa77eb4c61149843fb9',
    'December kamikiri population mismatch');
  const stage = verifyBatch('kam-1066', entries, notes);
  assert.equal(population(stage.prior), '0386f57cd375eba8445ca84b372bb4a6188ef93542c4c2d50c49be2188cf49cf');
  return stage;
}

// A fresh July reconstruction still produces the independently reviewed July
// data. A complete December successor must be kept exactly, never rolled back.
// Reject mixed or forged batches instead of accepting per-row alternatives.
export function kabeNoteHistory(rows, legacy = null) {
  const entries = loadBatch('kiku25');
  const ids = new Set(entries.map(entry => entry.row_id));
  const notes = new Map(rows.map(row => [row.record_id, row]));
  assert.equal(notes.size, rows.length, 'Duplicate Kabe note');
  for (const id of notes.keys()) assert.ok(ids.has(id), 'Unexpected Kabe note ' + id);
  if (legacy) {
    assert.equal(legacy.length, entries.length, 'Kabe July population size');
    const approved = new Map(legacy.map(row => [row.record_id, row]));
    for (const entry of entries) {
      const row = approved.get(entry.row_id);
      assert.ok(row, entry.row_id);
      assert.equal(sha(encode(row)), entry.row_sha256, 'Kabe July mismatch ' + entry.row_id);
    }
  }
  const historical = entries.every(entry => {
    const note = notes.get(entry.row_id);
    return !note || sha(encode(note)) === entry.row_sha256;
  });
  if (historical) return null;
  assert.equal(notes.size, entries.length, 'Incomplete December Kabe notes');
  return verifyBatch('kiku25', entries, notes);
}

// The guide had 235 ecology records in July. Subsequent edits separated
// seven season rows and revised the single a231 summer-host sentence.
// Require the entire original approval and the entire later profile.
export function aphidNoteHistory(rows, legacy) {
  const entries = loadBatch('aph242');
  const notes = new Map(rows.map(row => [row.record_id, row]));
  const july = new Map(legacy.map(row => [row.record_id, row]));
  assert.deepEqual([notes.size, rows.length, july.size, legacy.length], [242, 242, 235, 235]);
  const stage = verifyBatch('aph242', entries, notes);
  let same = 0;
  let split = 0;
  let revised = 0;
  for (const entry of entries) {
    const id = entry.row_id;
    const before = stage.prior.get(id);
    assert.equal(sha(encode(stage.approved.get(id))), entry.output_row_sha256, id);
    if (entry.july_profile === 'separate_season') {
      const root = july.get(id.replace(/-adult-season$/, ''));
      assert.ok(!july.has(id) && root && id.endsWith('-adult-season'), id);
      assert.ok(root.content.includes(before.content), id);
      assert.deepEqual(before, { ...root, record_id: id, note_type: '出現時期', content: before.content }, id);
      split += 1;
      continue;
    }
    const approved = july.get(id);
    assert.ok(approved, id);
    if (entry.july_profile === 'identical') {
      assert.deepEqual(before, approved, id);
      same += 1;
      continue;
    }
    assert.equal(entry.july_profile, 'changed', id);
    assert.deepEqual(before, { ...approved, content: before.content }, id);
    if (id !== 'note-aphid-guide-a231-species-21047-ecology') {
      const season = stage.prior.get(id + '-adult-season');
      assert.ok(season, id);
      const condensed = approved.content.replaceAll(' ', '');
      assert.ok([before.content + season.content, season.content + before.content].includes(condensed), id);
    }
    revised += 1;
  }
  assert.deepEqual([same, split, revised], [227, 7, 8]);
  return stage;
}
