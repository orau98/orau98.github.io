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
  ['j15b', ['4ef33d1b06d795d0a1d116867d2e0cd29397a7aaf9140dd21d9284d43c7f910f', 15, 2, 0]],
  ['j14c', ['fa45cd4d958d916321d7a371f9ca1c15e55fbd8fe5b0e3bec154ee0f24af2f33', 14, 2, 0]],
  ['j1d', ['4e6dba33171cb2e88633528bd91593818a519668535105e5b2c744e80b767256', 1, 1, 0]],
  ['bt250', ['33eea5a13f7340367593ee695f1a9744c58bb3362c03cd2996992adb16ba1bc5', 250, 204, 16]],
  ['kh281', ['01504db7dda779118bbea868b577674adefa5833c3dba566a4242c86a20c1dd8', 281, 81, 21]],
  ['hh225', ['ff6b2a227891ef0c9279cef10d83935eb8658e98bd2dee0ca3e0aa98d649f621', 225, 1, 50]],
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
    // For standalone reference repairs the note body remains unchanged.
    const citation = entry.field === 'reference';
    const dateChange = id === 'note-literature-20261201-059';
    assert.equal(citation, dateChange || ['note-literature-20261201-006', 'note-literature-20261201-064'].includes(id), id);
    if (dateChange) {
      assert.equal(label, 'j1d');
      assert.deepEqual([entry.old_year, entry.new_year], ['2012', '2016']);
      assert.equal(entry.evidence_reference, entry.after);
    }
    if (citation) assert.equal(entry.before, entry.source, id);
    const beetle = label === 'kh281';
    const handbook = label === 'hh225';
    const before = {
      record_id: id, insect_id: entry.insect_id, note_type: citation ? current.note_type : entry.field,
      content: citation ? current.content : entry.before, reference: entry.source,
      page: entry.old_page, year: dateChange || beetle || handbook ? entry.old_year : current.year,
    };
    assert.equal(sha(encode(before)), entry.row_sha256, id);
    const after = { ...before, [citation ? 'reference' : 'content']: entry.after, page: entry.new_page, year: dateChange ? entry.new_year : before.year };
    if (beetle) {
      if (entry.old_year !== entry.new_year) assert.match(entry.new_year, /^(2006|2009|2011)$/, id);
      if (entry.source !== entry.new_reference) {
        assert.equal(entry.new_reference, entry.evidence_reference, id);
        assert.equal(entry.new_reference, '神奈川虫報 (156): 日本産ハムシ科生態覚書 (1)', id);
      }
      const larval = ['note-900003', 'note-900004', 'note-900005'].includes(id);
      assert.equal(entry.new_type, larval ? '生態情報' : entry.field, id);
      if (larval) assert.equal(entry.after, '幼虫期：' + entry.before + '。', id);
      Object.assign(after, { year: entry.new_year, reference: entry.new_reference, note_type: entry.new_type });
      const changed = Object.keys(before).filter(key => before[key] !== after[key]);
      assert.equal(changed.join(';'), entry.changed_fields, id);
      assert.equal(sha(encode(after)), entry.output_row_sha256, id);
    }
    if (handbook) {
      const folio = id === 'note-000368';
      assert.equal(entry.source, 'ハムシハンドブック', id);
      assert.equal(entry.source, entry.new_reference, id);
      assert.equal(entry.new_type, entry.field, id);
      assert.equal(entry.after, entry.before, id);
      assert.equal(entry.changed_fields, folio ? 'page;year' : '', id);
      if (folio) {
        assert.deepEqual([entry.old_page, entry.old_year, entry.new_page, entry.new_year], ['', '', '62', '2014']);
        assert.equal(entry.hhb_july_hold, 'yes');
      } else {
        assert.equal(entry.old_page, entry.new_page, id);
        assert.equal(entry.old_year, entry.new_year, id);
      }
      after.year = entry.new_year;
      assert.equal(sha(encode(after)), entry.output_row_sha256, id);
    }
    if (label === 'bt250') {
      const captive = id === 'note-1005092';
      assert.equal(entry.new_type, captive ? '生態情報' : entry.field, id);
      if (captive) {
        assert.equal(entry.field, '出現時期');
        assert.match(entry.after, /飼育室での記録/);
        after.note_type = entry.new_type;
      }
      assert.equal(sha(encode(after)), entry.output_row_sha256, id);
    }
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

// The 14 jewel-beetle citations are a later field-level correction, not
// a second batch of original page comparisons. The signed 404-row batch
// and July approvals see their exact former inputs only in this projection.
function beforeJewelCitations(notes) {
  const raw = fs.readFileSync(new URL(
    '../../data/source_audits/december-2026-12-15-tama-citations14.csv', import.meta.url,
  ));
  assert.equal(sha(raw), '06a48b8ee887201e8dd80977fb4a393605ffa8ebfdf04832142d6da364c88119', 'Jewel citation evidence changed');
  const { data, errors } = Papa.parse(raw.toString('utf8'), { header: true, skipEmptyLines: true });
  assert.deepEqual(errors, []);
  assert.equal(data.length, 14);
  const source = new Map(loadBatch('tama404').map(entry => [entry.row_id, entry]));
  const snap = new Map(notes);
  const seen = new Set();
  for (const entry of data) {
    const id = entry.row_id;
    assert.ok(!seen.has(id), id);
    seen.add(id);
    const prior = source.get(id);
    const row = notes.get(id);
    assert.ok(prior && row && prior.decision === 'retain', id);
    assert.equal(entry.source_commit, prior.source_commit, id);
    assert.equal(entry.source_sha256, prior.source_sha256, id);
    assert.equal(entry.insect_id, prior.insect_id, id);
    assert.equal(entry.row_sha256, prior.row_sha256, id);
    assert.equal(entry.changed_fields, 'page;year', id);
    assert.equal(entry.old_year.replace(/\)$/, ''), entry.taxonomic_year, id);
    assert.equal(entry.colophon_pdf_page, '104', id);
    assert.equal(entry.publication_date, '2013-09-20', id);
    assert.equal(entry.new_year, '2013', id);
    assert.deepEqual([row.page, row.year], [entry.new_page, entry.new_year], id);
    assert.equal(sha(encode(row)), entry.output_row_sha256, id);
    const before = { ...row, page: entry.old_page, year: entry.old_year };
    assert.equal(sha(encode(before)), prior.row_sha256, id);
    snap.set(id, before);
  }
  assert.equal(population(snap), '7c7ce1d9ca52d18217448d1a2f41be3286f53c7325a02267927faed6ebef0c20', 'Jewel citation predecessor mismatch');
  return snap;
}
// Two formerly held records have separate positive evidence. Bind both
// current rows and their exact kh281 predecessors; no global ID remapping.
function beforeKanagawaClarifications(notes, subset = false) {
  const raw = fs.readFileSync(new URL(
    '../../data/source_audits/december-2026-12-15-kanagawa-clarifications2.csv', import.meta.url,
  ));
  assert.equal(sha(raw), '2f77cd390bc3eb503e81b894b755859d4034912717b440560f0798a49a8e6cfa', 'Kanagawa clarification evidence changed');
  const { data, errors } = Papa.parse(raw.toString('utf8'), { header: true, skipEmptyLines: true });
  assert.deepEqual(errors, []);
  assert.deepEqual(data.map(entry => entry.row_id), ['note-000564', 'note-20260508-hostecology-003']);
  const source = new Map(loadBatch('kh281').map(entry => [entry.row_id, entry]));
  const snap = new Map(notes);
  if (subset) assert.equal(notes.size, source.size, 'Kanagawa history size');
  for (const entry of data) {
    const id = entry.row_id;
    const previous = source.get(id);
    const row = notes.get(id);
    assert.ok(previous && row && previous.decision === 'hold', id);
    assert.equal(previous.scope, 'alternative_source_unresolved', id);
    assert.equal(previous.row_sha256, entry.row_sha256, id);
    assert.equal(previous.source_commit, entry.source_commit, id);
    assert.equal(previous.source_sha256, entry.source_sha256, id);
    assert.equal(entry.new_reference, previous.evidence_reference, id);
    assert.equal(entry.new_reference, '神奈川虫報 (156): 日本産ハムシ科生態覚書 (1)', id);
    assert.equal(entry.new_year, '2006', id);
    assert.equal(row.note_type, '生態情報', id);
    assert.equal(sha(encode(row)), entry.output_row_sha256, id);
    const before = {
      record_id: id, insect_id: previous.insect_id, note_type: previous.field,
      content: previous.before, reference: previous.source, page: previous.old_page, year: previous.old_year,
    };
    assert.equal(sha(encode(before)), previous.row_sha256, id);
    const changed = Object.keys(before).filter(field => before[field] !== row[field]);
    assert.equal(entry.changed_fields, changed.join(';'), id);
    assert.equal(changed.join(';'), id === 'note-000564'
      ? 'content;reference;page;year' : 'insect_id;reference;page;year', id);
    assert.deepEqual(row, {
      ...before, insect_id: entry.new_insect_id, content: entry.after, reference: entry.new_reference,
      page: entry.new_page, year: entry.new_year,
    }, id);
    snap.set(id, before);
  }
  assert.equal(population(snap), subset ? 'f827b9b800cfc74700068854940567454b76c9436401820b9ad648aa96c0fc43'
    : '098d4ce5578717b412ab6c12b6270ef3ca5c050f6626f4460019e16ca327257f', 'Kanagawa clarification predecessor mismatch');
  return snap;
}
// The 2026-12-23 source-role correction added four independently verified
// ecology notes after the signed December recheck. Authenticate exactly that
// late population before projecting the older fixture; do not relax old hashes.
// The later III note audit is a fixed, exact successor. Reverse it only
// for historical validation, after authenticating every changed or removed
// row. A partial or reverted successor is an error, never a fallback.
// Exact successor projection preserves sealed earlier source ledgers.
function nextOriginalNoteLedger() {
  const raw=fs.readFileSync(new URL('../../data/source_audits/next-original-general_notes-2026-12-23.json',import.meta.url));
  assert.equal(sha(raw),'ae0a793dd64aeb74d80e5d82c4d7d3cd347e5eff99ee9297b8c554c2725a238b','Next original note ledger changed');
  const ledger=JSON.parse(raw);
  assert.deepEqual(ledger.counts,{modified:11,removed:7});
  assert.equal(ledger.changes.length,18);
  assert.equal(new Set(ledger.changes.map(c => c.id)).size,18);
  return ledger.changes;
}
function restoreExactNextNotes(notes, changes) {
  const prior=new Map(notes);
  for(const {id,before,after,evidence} of changes) {
    assert.ok(evidence && before.record_id===id,id);
    if(after===null) assert.ok(!notes.has(id),'Removed next note reappeared: '+id);
    else { assert.equal(after.record_id,id);assert.deepEqual(notes.get(id),after,'Next note successor mismatch: '+id);assert.notDeepEqual(before,after,id); }
    prior.set(id,{...before});
  }
  return prior;
}
function followingOriginalNoteLedger() {
  const raw=fs.readFileSync(new URL('../../data/source_audits/following-original-general_notes-2026-12-23.json',import.meta.url));
  assert.equal(sha(raw),'a98c50bb0106c24678f58d1303d65910968978ec37d7b48b215b15fed667f7c1','Following original note ledger changed');
  const ledger=JSON.parse(raw);
  assert.deepEqual(ledger.counts,{modified:14,removed:0});
  assert.equal(ledger.changes.length,14);
  assert.equal(new Set(ledger.changes.map(c=>c.id)).size,14);
  return ledger.changes;
}
function additionalOriginalNoteLedger() {
  const raw=fs.readFileSync(new URL('../../data/source_audits/additional-original-general_notes-2026-12-23.json',import.meta.url));
  assert.equal(sha(raw),'3d6d1053a7922bba5ce1d95cf0bb01d233d4d3c0bd54c270bf788072c3fa62ea','Additional original note ledger changed');
  const ledger=JSON.parse(raw);
  assert.equal(ledger.base_commit,'06c02e8e0961b0534809b9a7434b231c58c8a457');
  assert.deepEqual(ledger.counts,{modified:2,removed:0});
  assert.equal(ledger.changes.length,2);
  assert.equal(new Set(ledger.changes.map(c=>c.id)).size,2);
  return ledger.changes;
}
// The three later original-image ecology corrections supersede historical
// note content only. Verify all current columns before projecting the sealed
// predecessor; never rewrite the current CSV or accept a rolled-back row.
function kamikiriThreeLedger() {
  const raw = fs.readFileSync(new URL('../../data/source_audits/dec23-kamikiri-notes-three-2026-12-23.json', import.meta.url));
  assert.equal(sha(raw), 'c0cd95f358fed92fe29c9383cc9ae033a8eb5af2994f994813222b50a4a66a2d',
    'Kamikiri three successor ledger changed');
  const changes = JSON.parse(raw);
  assert.equal(changes.length, 3);
  assert.equal(new Set(changes.map(({ before }) => before.record_id)).size, 3);
  return changes;
}
export function notesBeforeKamikiriThree(current) {
  const changes = kamikiriThreeLedger();
  const prior = new Map(current);
  for (const { before, after, source_evidence } of changes) {
    const id = before.record_id;
    assert.ok(id && source_evidence, id);
    assert.deepEqual(Object.keys(before).sort(), ['content','insect_id','note_type','page','record_id','reference','year']);
    assert.notEqual(before.content, after.content, id);
    assert.deepEqual(after, { ...before, content: after.content }, id);
    assert.deepEqual(current.get(id), after, 'Kamikiri three note successor mismatch: ' + id);
    prior.set(id, { ...before });
  }
  return prior;
}
// Citation-only successors preserve the sealed source-note history. Require
// the complete 22-row successor, not a permissive old/new reference alias.
export function notesBeforeCitation188(current) {
  const raw = fs.readFileSync(new URL('../../data/source_audits/dec23-exact-citation188-2026-12-23.json', import.meta.url));
  assert.equal(sha(raw), '29b829255140eab6715c1976147206f4e820a9abcb25d59738b6621e273d0c5e',
    'Citation188 successor ledger changed');
  const ledger = JSON.parse(raw);
  const changes = ledger.rekeys.filter(row => row.table === 'general_notes');
  assert.equal(changes.length, 22);
  assert.equal(new Set(changes.map(c => c.before.record_id)).size, 22);
  const prior = new Map(current);
  for (const { before, after, url } of changes) {
    const id = before.record_id;
    assert.ok(url && id, id);
    assert.deepEqual(Object.keys(before).sort(), ['content','insect_id','note_type','page','record_id','reference','year']);
    assert.notEqual(before.reference, after.reference, id);
    assert.deepEqual(after, { ...before, reference: after.reference }, id);
    assert.deepEqual(current.get(id), after, 'Citation188 note successor mismatch: ' + id);
    prior.set(id, { ...before });
  }
  return prior;
}
// The integrated original-page audit supersedes only note016's citation.
// All seven fields must match its sealed successor before projecting the old row.
export function notesBeforeIntegrated117(current) {
  const raw = fs.readFileSync(new URL('../../data/source_audits/dec23-integrated117-2026-12-23.json', import.meta.url));
  assert.equal(sha(raw), '67ea15da3ac308aa16b7d1851417e24872160832de17369d68155b1c904e8d25',
    'Integrated117 successor ledger changed');
  const { id, before, after } = JSON.parse(raw).noteChange;
  assert.equal(id, 'note-literature2-20261201-016');
  assert.equal(before.record_id, id);
  assert.deepEqual(Object.keys(before).sort(), ['content','insect_id','note_type','page','record_id','reference','year']);
  assert.equal(before.reference, 'takahashi-tsubota-2025-crambidae');
  assert.equal(after.reference, 'matsui-naka-2023-patania pp. 275-276; takahashi-tsubota-2025-crambidae p. 16');
  assert.deepEqual(after, { ...before, reference: after.reference });
  assert.deepEqual(current.get(id), after, 'Integrated117 note successor mismatch: ' + id);
  const prior = new Map(current);
  prior.set(id, { ...before });
  return prior;
}
export function notesBeforeContinuingOriginal(current) {
  current = notesBeforeCitation188(notesBeforeKamikiriThree(notesBeforeIntegrated117(current)));
  const additional=restoreExactNextNotes(current,additionalOriginalNoteLedger());
  const notes=restoreExactNextNotes(restoreExactNextNotes(additional,followingOriginalNoteLedger()),nextOriginalNoteLedger());
  const raw=fs.readFileSync(new URL('../../data/source_audits/continuing-original-general_notes-2026-12-23.json',import.meta.url));
  assert.equal(sha(raw),'edee236d640ef6a5315e50f96848ff012ec1beb9406a414b333184ae635434d7','Continuing original note ledger changed');
  const ledger=JSON.parse(raw);
  assert.deepEqual(ledger.counts,{modified:9,removed:20});
  assert.equal(ledger.changes.length,29);
  const prior=new Map(notes),seen=new Set();
  for (const {id,before,after,evidence} of ledger.changes) {
    assert.ok(id && !seen.has(id) && evidence,id);
    seen.add(id);assert.equal(before.record_id,id);
    if(after===null)assert.ok(!notes.has(id),'Removed later note reappeared: '+id);
    else{assert.equal(after.record_id,id);assert.deepEqual(notes.get(id),after,'Later note successor mismatch: '+id);assert.notDeepEqual(before,after,id);}
    prior.set(id,{...before});
  }
  return prior;
}
export function notesBeforeZukan3Original(current) {
  const notes=notesBeforeContinuingOriginal(current);
  const raw = fs.readFileSync(new URL(
    '../../data/source_audits/zukan3-notes-original-2026-12-23.json', import.meta.url,
  ));
  assert.equal(sha(raw), '14146bc823412546674002559171034563022248f5b8d0a2f3c772f5bac94f35',
    'Zukan3 original note ledger changed');
  const ledger = JSON.parse(raw);
  assert.deepEqual(ledger.counts, { modified: 13, removed: 4 });
  assert.equal(ledger.changes.length, 17);
  const prior = new Map(notes);
  const seen = new Set();
  let modified = 0;
  let removed = 0;
  for (const { id, before, after, evidence } of ledger.changes) {
    assert.ok(id && !seen.has(id) && evidence, id);
    seen.add(id);
    assert.equal(before.record_id, id);
    assert.equal(before.reference, '日本産蛾類標準図鑑3', id);
    if (after === null) {
      assert.ok(!notes.has(id), 'Removed Zukan3 note reappeared: ' + id);
      removed++;
    } else {
      assert.equal(after.record_id, id);
      assert.deepEqual(notes.get(id), after, 'Zukan3 note successor mismatch: ' + id);
      assert.notDeepEqual(before, after, id);
      modified++;
    }
    prior.set(id, { ...before });
  }
  assert.deepEqual([modified, removed], [13, 4]);
  return prior;
}

export function notesBeforeSourceRoleCorrections(current) {
  const notes = notesBeforeZukan3Original(current);
  const prior = new Map(notes);
  const late = new Map();
  for (const id of [
    'note-aphid-prey-901797-901798',
    'note-aphid-prey-morimoto1993-1039',
    'note-aphid-prey-hattori2022-1039',
    'note-adult-habitat-901946',
  ]) {
    const row = notes.get(id);
    assert.ok(row, 'Missing source role note: ' + id);
    late.set(id, row);
    prior.delete(id);
  }
  assert.equal(population(late), 'c5c7bf9ec096137d30449df6d5b772bed14adfa72234e6198f89ab55fe7b32eb',
    '2026-12-23 source role notes population mismatch');
  return prior;
}

export function notesBeforeSupplement(notes) {
  assert.equal(population(notes), '3e916087ba5a50e7675d9dd5f9876f82a41fdbb3d21ec1b4cfb0040dcc3ce7e0',
    'December supplemental population mismatch');
  const asReviewed = beforeJewelCitations(beforeKanagawaClarifications(notes));
  const previous = new Map(asReviewed);
  const seen = new Set();
  for (const label of batches.keys()) {
    const { prior } = verifyBatch(label, loadBatch(label), asReviewed);
    for (const [id, before] of prior) {
      assert.ok(!seen.has(id), id);
      seen.add(id);
      previous.set(id, before);
    }
  }
  assert.equal(seen.size, 3677);
  assert.equal(population(previous), '5ece5f3fe1934f9017a80f4ddf654fb28dbe3d69521a85c79366fdfb8424a5a3',
    'Pre-supplement population mismatch');
  return previous;
}

// This helper is also used by the July replayers. Accept the complete
// authenticated successor, or leave the original pending path untouched.
// A partial downstream recheck must never be overwritten by the old audit.
// Complete source-page-only successors must be restored for historical
// replay, then returned as the approved records. No partial publication
// may be mistaken for an old replayable snapshot.
const longhornPageLedgers = [
  ['longhorn-page-batch1-original-2026-12-24.json', 'af990d9f2b055e7ee40b78dfeff8c0d6dfa22d225ddb5bca84ea78ee2f8faa78', 108],
  ['longhorn-page-batch2-original-2026-12-24.json', 'b2087e6964cf9beadc72d7bc36278580f114d91ea423181613c9fe6bc056eb1c', 108],
  ['longhorn-page-batch3-original-2026-12-24.json', '2bfa2915736e9bea1e491cbe5b7a114d1b2d995ce68bbff19f6d58a20927898c', 107],
];
function restoreLonghornPageHistory(notes) {
  const approved = [];
  let restored = new Map(notes);
  let laterPublication = false;
  for (const [name, digest, count] of [...longhornPageLedgers].reverse()) {
    const raw = fs.readFileSync(new URL('../../data/source_audits/' + name, import.meta.url));
    assert.equal(sha(raw), digest, 'Longhorn page ledger changed');
    const { rows: changes } = JSON.parse(raw);
    assert.equal(changes.length, count);
    assert.equal(new Set(changes.map(x=>x.before.record_id)).size,count);
    if (!changes.some(({after}) => encode(restored.get(after.record_id) || {}) === encode(after))) {
      assert.ok(!laterPublication, 'Longhorn page successor sequence mismatch: ' + name);
      continue;
    }
    laterPublication = true;
    for (const {before, after, changedFields} of changes) {
      const id = before.record_id;
      assert.deepEqual(changedFields, ['page'], id);
      assert.deepEqual(after, {...before, page: after.page}, id);
      assert.equal(before.page, '', id);
      assert.ok(after.page,id);
      assert.deepEqual(restored.get(id), after, 'Longhorn page successor mismatch: ' + id);
      restored.set(id, before);
      approved.push(after);
    }
  }
  return {restored, approved};
}
// Source-scope successors may be projected solely for historical replay
// after checking the complete, independent source fixture and exact old/new rows.
function sourceScope24History(notes, ids, count, label) {
  const raw=fs.readFileSync(new URL('../../data/source_audits/c-sourcescope24-original-2026-12-25.json',import.meta.url));
  assert.equal(sha(raw),'558102fa0d10b5ef1e6d0d3d32bd30f18ece3fa634a6b277240d9a8f798ddc3a','SourceScope24 ledger changed');
  const changes=JSON.parse(raw).changes.filter(c=>ids.has(c.id));
  assert.equal(changes.length,count,label);
  assert.equal(new Set(changes.map(c=>c.id)).size,count,label);
  const applied=changes.some(c=>encode(notes.get(c.id)||{})===encode(c.after));
  const previous=new Map(notes);
  if(applied)for(const c of changes){
    assert.deepEqual(notes.get(c.id),c.after,label+' exact source-scope successor mismatch: '+c.id);
    previous.set(c.id,{...c.before});
  }
  return {previous,publish:stage=>{
    if(applied)for(const c of changes){assert.deepEqual(stage.approved.get(c.id),c.before,label+' predecessor mismatch: '+c.id);stage.approved.set(c.id,c.after);}
    return stage;
  }};
}
// Scope-only successors preserve entire historic source populations. Authenticate
// every changed row before reversing it solely for historical replay; publish
// only the exact approved scope qualifiers on the current stage.
function scope32History(notes, ids, count, label) {
  const raw=fs.readFileSync(new URL('../../data/source_audits/c-scope32-original-2026-12-25.json',import.meta.url));
  assert.equal(sha(raw),'d35ef256be7cdccd89bd291b52e56e51534e86fb7a3370d571f8f126db0a352b','Source scope32 ledger changed');
  const changes=JSON.parse(raw).changes.filter(c=>ids.has(c.id));
  assert.equal(changes.length,count,label);
  assert.equal(new Set(changes.map(c=>c.id)).size,count,label);
  for(const c of changes)assert.deepEqual(Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]),['content'],c.id);
  const applied=changes.some(c=>encode(notes.get(c.id)||{})===encode(c.after));
  const previous=new Map(notes);
  if(applied)for(const c of changes){
    assert.deepEqual(notes.get(c.id),c.after,label+' exact scope32 successor mismatch: '+c.id);
    previous.set(c.id,{...c.before});
  }
  return {previous,publish:stage=>{
    if(applied)for(const c of changes){assert.deepEqual(stage.approved.get(c.id),c.before,label+' predecessor mismatch: '+c.id);stage.approved.set(c.id,{...c.after});}
    return stage;
  }};
}
export function kamikiriNoteHistory(rows) {
  const entries = loadBatch('kam-1066');
  const ids = new Set(entries.map(row => row.row_id));
  const target = rows.filter(row => ids.has(row.record_id));
  let notes = new Map(target.map(row => [row.record_id, row]));
  assert.equal(notes.size, target.length, 'Duplicate kamikiri note ID');
  const scope32=scope32History(notes,ids,27,'Kamikiri');notes=scope32.previous;
  const sourceScope=sourceScope24History(notes,ids,9,'Kamikiri');notes=sourceScope.previous;
  // Recognize only the authenticated, exact successor within this historical batch.
  const scopeRaw=fs.readFileSync(new URL('../../data/source_audits/c-negative-scope8-original-2026-12-25.json',import.meta.url));
  assert.equal(sha(scopeRaw),'bef3a1f4e76ce2649ac6c91b20ce03a5c3d8afa0f646ee31dfe127bb82e94e5a','Negative scope ledger changed');
  const scopeChanges=JSON.parse(scopeRaw).changes.filter(c=>ids.has(c.id));
  assert.equal(scopeChanges.length,1);
  const scopeSuccessors=[];
  for(const c of scopeChanges) if(encode(notes.get(c.id)||{})===encode(c.after)){
    notes.set(c.id,c.before);scopeSuccessors.push(c);
  }
  const publishScopeSuccessors=stage=>{for(const c of scopeSuccessors){assert.deepEqual(stage.approved.get(c.id),c.before,c.id);stage.approved.set(c.id,c.after);}return stage;};
  const pageSuccessors = restoreLonghornPageHistory(notes);
  notes = pageSuccessors.restored;
  const publishPageSuccessors = stage => { for (const after of pageSuccessors.approved) { assert.deepEqual(stage.approved.get(after.record_id), {...after, page: ''}, after.record_id); stage.approved.set(after.record_id, after); } return stage; };
  const threeChanges = kamikiriThreeLedger();
  // Preserve genuinely historical July pending inputs, but a partial
  // later successor (one or two updated rows) must fail closed.
  const hasThreeSuccessor = threeChanges.some(({ after }) =>
    notes.has(after.record_id) && encode(notes.get(after.record_id)) === encode(after));
  if (hasThreeSuccessor) notes = notesBeforeKamikiriThree(notes);
  const fingerprint = population(notes);
  if (fingerprint === '0386f57cd375eba8445ca84b372bb4a6188ef93542c4c2d50c49be2188cf49cf') return null;
  // Only the complete and independently authenticated new successor may
  // project into the 1066-row December audit. Historical pending inputs
  // remain eligible under the old checks; partial successors fail closed.
  const nextChanges=nextOriginalNoteLedger().filter(c=>ids.has(c.id));
  if(nextChanges.some(c=>c.after && notes.has(c.id) && encode(notes.get(c.id))===encode(c.after))) {
    const previous=restoreExactNextNotes(notes,nextChanges);
    assert.equal(population(previous),'4836434cd21f8212805e709dd1bf67a81892245b27e18fa77eb4c61149843fb9','December kamikiri predecessor mismatch');
    const stage=verifyBatch('kam-1066',entries,previous);
    assert.equal(population(stage.prior),'0386f57cd375eba8445ca84b372bb4a6188ef93542c4c2d50c49be2188cf49cf');
    for(const c of nextChanges){if(c.after===null)stage.approved.delete(c.id);else stage.approved.set(c.id,c.after);}
    if (hasThreeSuccessor) for (const { after } of threeChanges) stage.approved.set(after.record_id, after);
    return scope32.publish(sourceScope.publish(publishScopeSuccessors(publishPageSuccessors(stage))));
  }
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
  return scope32.publish(sourceScope.publish(publishScopeSuccessors(publishPageSuccessors(stage))));
}

// A fresh July reconstruction still produces the independently reviewed July
// data. A complete December successor must be kept exactly, never rolled back.
// Reject mixed or forged batches instead of accepting per-row alternatives.
export function kabeNoteHistory(rows, legacy = null) {
  const entries = loadBatch('kiku25');
  const ids = new Set(entries.map(entry => entry.row_id));
  let notes = new Map(rows.map(row => [row.record_id, row]));
  assert.equal(notes.size, rows.length, 'Duplicate Kabe note');
  for (const id of notes.keys()) assert.ok(ids.has(id), 'Unexpected Kabe note ' + id);
  const scope=sourceScope24History(notes,ids,3,'Kabe');notes=scope.previous;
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
  return scope.publish(verifyBatch('kiku25', entries, notes));
}

// The guide had 235 ecology records in July. Subsequent edits separated
// seven season rows and revised the single a231 summer-host sentence.
// Require the entire original approval and the entire later profile.
export function aphidNoteHistory(rows, legacy) {
  const entries = loadBatch('aph242');
  let notes = new Map(rows.map(row => [row.record_id, row]));
  const july = new Map(legacy.map(row => [row.record_id, row]));
  assert.deepEqual([notes.size, rows.length, july.size, legacy.length], [242, 242, 235, 235]);
  const scope32=scope32History(notes,new Set(entries.map(e=>e.row_id)),4,'Aphid');notes=scope32.previous;
  const methodRaw=fs.readFileSync(new URL('../../data/source_audits/c-methodscope21-original-2026-12-25.json',import.meta.url));
  assert.equal(sha(methodRaw),'7f0e4d13ae3c20a5a4daef718185edebe0804a1b2ba2c7a4e709b47a17276370','Aphid method scope ledger changed');
  const method=JSON.parse(methodRaw).changes.filter(c=>c.after.reference==='日本原色アブラムシ図鑑');
  assert.equal(method.length,8);assert.equal(new Set(method.map(c=>c.id)).size,8);
  const hasMethod=method.some(c=>notes.get(c.id)?.content===c.after.content);
  if(hasMethod){
    for(const c of method)assert.deepEqual(notes.get(c.id),c.after,'Aphid exact method successor mismatch: '+c.id);
    for(const c of method)notes.set(c.id,{...c.before});
  }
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
  if(hasMethod)for(const c of method)stage.approved.set(c.id,{...c.after});
  return scope32.publish(stage);
}


// The July ledger remains authoritative for the July transaction, including
// the pre-oviposition fixture. A post-December transaction must authenticate
// the complete 250-row successor before exposing its pre-December projection.
// In particular, never accept arbitrary combinations of individually valid cells.
export function butterflyNoteHistory(rows) {
  const notes = new Map();
  for (const row of rows) {
    if (row.reference !== '日本産蝶類標準図鑑') continue;
    const { record_id, insect_id, note_type, content, reference, page, year } = row;
    assert.ok(record_id && !notes.has(record_id), 'Duplicate butterfly note ID');
    notes.set(record_id, { record_id, insect_id, note_type, content, reference, page, year });
  }
  const fingerprint = population(notes);
  const historic = new Set([
    '61f57c1784a3057a96c760f9536c35f875a1911ea547694542c41083b69acaec', // pending_ovip (264)
    '835f4437489dd2e2b6b4b66c1de8f7cb467eee90f481049911ee298821e8b0a9', // pending (263)
    '9f9b73b9d9f9d2a4e45f6ef2a633a029abd28df6bf4714bccb1c9402b778a67e', // July_ovip (250)
    '4a847c4a9cabc4c7214802c0dbb1bcc373461a9e05929001c69594273fc36345', // July (249)
    '3ab5bfb2c2fb17b7099874410efbbd0004dd8689bb5fa237cd6364260ac2d5c0', // baseline_ovip (250)
    '03dc85579e809355da9727ff4e970a2b8921a2bb9136b3dbf161355e817487d6', // baseline (249)
  ]);
  if (historic.has(fingerprint)) return null;
  const methodRaw=fs.readFileSync(new URL('../../data/source_audits/c-methodscope21-original-2026-12-25.json',import.meta.url));
  assert.equal(sha(methodRaw),'7f0e4d13ae3c20a5a4daef718185edebe0804a1b2ba2c7a4e709b47a17276370','Butterfly method scope ledger changed');
  const method=JSON.parse(methodRaw).changes.filter(c=>c.after.reference==='日本産蝶類標準図鑑');
  assert.deepEqual(method.map(c=>c.id).sort(),['note-000249','note-1004983']);
  if(method.some(c=>JSON.stringify(notes.get(c.id))===JSON.stringify(c.after))) {
    for(const c of method) assert.deepEqual(notes.get(c.id),c.after,'Butterfly guide population drifted or mixes historical and current records');
    for(const c of method) notes.set(c.id,{...c.before});
  }
  // A source-verified successor moved one butterfly note and corrected its
  // source page and text. Authenticate the exact new row before reversing it
  // solely for the sealed historical population checks.
  const additional = additionalOriginalNoteLedger().filter(c => c.after.reference === '日本産蝶類標準図鑑');
  assert.equal(additional.length,1);
  assert.equal(additional[0].id,'note-1005174');
  assert.deepEqual(notes.get(additional[0].id),additional[0].after,
    'Butterfly guide population drifted or mixes historical and current records');
  const prior=restoreExactNextNotes(notes,additional);
  assert.equal(population(prior), 'c570b171e752c2c1623f9b1ad278f1f6555652df15aed92c555e4502d4c8b9d5',
    'Butterfly guide population drifted or mixes historical and current records');
  const stage = verifyBatch('bt250', loadBatch('bt250'), prior);
  assert.equal(population(stage.prior), '3ab5bfb2c2fb17b7099874410efbbd0004dd8689bb5fa237cd6364260ac2d5c0');
  return stage;
}


function sourceScope2H072() {
  const raw=fs.readFileSync(new URL('../../data/source_audits/c-sourcescope2-original-2026-12-25.json',import.meta.url));
  assert.equal(sha(raw),'d6b60af727099711577aa071b6d2adf92bcbf0bdcd4c9270bd55a59d720460ff','SourceScope2 exact ledger changed');
  const {changes,retained}=JSON.parse(raw);
  assert.equal(changes.length,2);
  assert.equal(retained.length,1);
  const c=changes.find(z=>z.id==='note-20260508-hostecology-024');
  assert.ok(c&&c.before.record_id===c.after.record_id&&c.after.insect_id==='species-H072');
  assert.deepEqual(Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]),['content']);
  return c;
}

// The 198 source-6 records are a full July transaction. A canonical host
// merge alone does not prove that their notes are an intact successor.
export function assertSource6NotePopulation(rows) {
  let notes = new Map(rows.map(row => [row.record_id, row]));
  assert.equal(notes.size, 198, 'Source6 duplicate or missing note');
  notes=scope32History(notes,new Set(['note-hamushi6-audit-20260712-0098']),1,'Source6').previous;
  const fingerprint = population(notes);
  if (fingerprint === '8b9e2d8bf3da44e7d2af7601f661b225a0dcc7447b88a070b7c7130b5ce7d98c') return;
  const c=sourceScope2H072();
  assert.deepEqual(notes.get(c.id),c.after,'Source6 notes drifted or exact future original-evidence row rolled back');
  notes.set(c.id,c.before);
  assert.equal(population(notes), '59c6c94b239c03201bfde9886dd9a076f84256ad849120717a1b5fff16d07cf4',
    'Source6 notes drifted or mix July and December rows');
}


export function kanagawaNoteHistory(rows) {
  const entries = loadBatch('kh281');
  const selected = new Set(entries.map(e => e.row_id));
  let notes = new Map();
  for (const { record_id, insect_id, note_type, content, reference, page, year } of rows) {
    if (!selected.has(record_id)) continue;
    assert.ok(!notes.has(record_id), 'Duplicate Kanagawa note ' + record_id);
    notes.set(record_id, { record_id, insect_id, note_type, content, reference, page, year });
  }
  const scope32=scope32History(notes,selected,1,'Kanagawa');notes=scope32.previous;
  const c=sourceScope2H072();
  assert.ok(selected.has(c.id));
  const applied=encode(notes.get(c.id)||{})===encode(c.after);
  if(applied) notes.set(c.id,c.before);
  const scope=sourceScope24History(notes,selected,1,'Kanagawa');
  const stage=scope.publish(verifyBatch('kh281', entries, beforeKanagawaClarifications(scope.previous, true)));
  if(applied){assert.deepEqual(stage.approved.get(c.id),c.before,c.id);stage.approved.set(c.id,c.after);}
  return scope32.publish(stage);
}
