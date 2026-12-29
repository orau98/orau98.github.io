import { beforeButterflyLarvaeRaw } from './shirozuHara.mjs';
import { projectPlantNamePriorRows, replayPlantNames } from './plantNameHistory.mjs';
import { projectEsakiiPriorRaw, projectEsakiiPriorRows } from './esakiiHostHistory.mjs';
import { projectPendingEightFile,projectPendingEightRows } from './pendingEightHistory.mjs';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import Papa from 'papaparse';
import { journalFieldRolePlan, projectJournalFieldRolePriorRaw, projectJournalFieldRolePriorRows } from './journalFieldRoleHistory.mjs';
import { journalSuccessorPlan, projectJournalSuccessorPriorRaw, projectJournalSuccessorPriorRows } from './journalSourceSuccessorHistory.mjs';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const rowDigest = rows => sha(JSON.stringify(rows.map(row =>
  Object.fromEntries(Object.keys(row).sort().map(k => [k, row[k]])))));
const rootDir = fileURLToPath(new URL('../../', import.meta.url));
const auditPath = 'data/source_audits/journal-source-additions-2026-12-27.json';
const expected = '6af734fe62e1a262dfb4c427f913cfaed38b333fc3d943848905cce73b594d54';

const observationReviewPath = 'data/source_audits/journal-observation-review-2026-12-27.json';
const observationDigest = 'ac339789c84838e20eb78e7784308ed7021dcfefc418aac00d61b905c7e0bdd5';

export function readJournalAudit(root = rootDir) {
  const bytes = fs.readFileSync(path.join(root, auditPath));
  if (sha(bytes) !== expected) throw new Error('Unexpected journal source audit digest');
  const audit = JSON.parse(bytes);
  const reviewBytes = fs.readFileSync(path.join(root, observationReviewPath));
  if (sha(reviewBytes) !== observationDigest) throw new Error('Unexpected observation review digest');
  audit.tables.hostplants = reviewObservations(audit.tables.hostplants, JSON.parse(reviewBytes));
  return audit;
}

// Keep the first publication intact. Only observation setting and approved notes
// may change. A role is checked separately from the observation setting.
function reviewObservations(published, review) {
  if (review.before_sha256 !== published.after_sha256) throw new Error('Wrong observation review base');
  const changes = new Map(review.rows.map(row => [row.id, row]));
  if (changes.size !== review.rows.length) throw new Error('Duplicate observation review');
  const rows = published.rows.map(row => {
    const record = row.after;
    if (!['文献', '訪花'].includes(record.observation_type)) return row;
    const check = changes.get(row.id);
    if (!check || check.decision !== 'include' || !check.approved_text || !check.reason ||
        check.insect_id !== row.insect_id || check.japanese_name !== row.japanese_name ||
        check.printed_page !== row.printed_page || check.source_key !== row.source_key ||
        !row.pdf_pages.every((page, index) => check.pdf_pages[index] === page) ||
        check.plant_name !== record.plant_name || check.before !== record.observation_type ||
        !['野外（国内）', '飼育（国内）', '文献', '文献（国内・明記）'].includes(check.after)) {
      throw new Error('Invalid journal observation: ' + row.id);
    }
    changes.delete(row.id);
    const after = { ...record, observation_type: check.after, notes: check.approved_text };
    return { ...row, reason: check.reason, approved_text: check.approved_text, after };
  });
  if (changes.size) throw new Error('Unmatched journal observation');
  return {
    ...published, published, rows,
    after_sha256: review.after_sha256,
    after_rows_sha256: review.after_rows_sha256,
  };
}

function replaceUnique(text, original, revised) {
  const at = text.indexOf(original);
  if (at < 0 || text.indexOf(original, at + original.length) >= 0) {
    throw new Error('Missing or ambiguous journal edit');
  }
  return text.slice(0, at) + revised + text.slice(at + original.length);
}

function replaceTail(text, original, revised) {
  if (!text.endsWith(original)) throw new Error('Missing journal appendix');
  return text.slice(0, text.length - original.length) + revised;
}

const csvLine = row => Papa.unparse([Object.values(row)]) + '\r\n';

function editTable(text, file, reverse) {
  const additions = [];
  for (const r of file.rows) {
    if (r.decision !== 'include' || !r.approved_text ||
        r.approved_text !== (r.after.content ?? r.after.notes) ||
        r.after[file.id_key] !== r.id) throw new Error('Unapproved journal row: ' + r.id);
    const next = csvLine(r.after);
    if (r.before === null) {
      if (!r.printed_page || !r.pdf_pages?.length || !r.source_key) {
        throw new Error('Missing source location: ' + r.id);
      }
      additions.push(next);
    } else {
      const old = csvLine(r.before);
      text = reverse ? replaceUnique(text, next, old) : replaceUnique(text, old, next);
    }
  }
  const appendix = additions.join('');
  return reverse ? replaceTail(text, appendix, '') : text + appendix;
}

function editBibliography(text, audit, reverse) {
  const additions = [];
  for (const { mode, entry, prior_entry: prior } of audit.sources) {
    if (mode === 'context') continue;
    if (mode === 'add') {
      additions.push(JSON.stringify(entry, null, 2).split('\n').map(s => '  ' + s).join('\n') + ',\n');
      continue;
    }
    if (mode !== 'extend' || !prior) throw new Error('Unknown source operation');
    const key = '    key: "' + entry.key + '",\n';
    const at = text.indexOf(key);
    const marker = '    pageLinks: {\n';
    const end = text.indexOf(marker, at);
    if (at < 0 || end < 0 || end > text.indexOf('\n  },', at)) throw new Error('Missing source: ' + entry.key);
    const head = text.slice(at, end + marker.length);
    const extra = Object.entries(entry.pageLinks)
      .filter(([label]) => !Object.hasOwn(prior.pageLinks, label))
      .map(([label, href]) => '      "' + label + '": "' + href + '",\n').join('');
    text = reverse ? replaceUnique(text, head + extra, head) : replaceUnique(text, head, head + extra);
  }
  const tail = '];\n';
  const next = additions.join('') + tail;
  return reverse ? replaceTail(text, next, tail) : replaceTail(text, tail, next);
}

// Only byte-for-byte matches can be replayed or projected for older audits.
// Reversal is for in-memory historical checks. Publication uses the forward result.
function transform(input, audit, table, reverse, strict) {
  const file = table ? audit.tables[table] : audit.bibliography;
  if (!file) return input;
  // The already published CSV is also an exact, verifiable starting point.
  if (file.published && sha(input) === file.published.after_sha256) {
    const prior = editTable(input.toString('utf8'), file.published, true);
    if (sha(prior) !== file.before_sha256) throw new Error('Unexpected journal review predecessor');
    input = Buffer.isBuffer(input) ? Buffer.from(prior) : prior;
  }
  const from = reverse ? file.after_sha256 : file.before_sha256;
  const to = reverse ? file.before_sha256 : file.after_sha256;
  const hash = sha(input);
  if (hash === to) return input;
  if (hash !== from) {
    if (strict) throw new Error('Unexpected journal input: ' + (table || file.file));
    return input;
  }
  const text = input.toString('utf8');
  const out = table ? editTable(text, file, reverse) : editBibliography(text, audit, reverse);
  if (sha(out) !== to) throw new Error('Unexpected journal output: ' + (table || file.file));
  return Buffer.isBuffer(input) ? Buffer.from(out) : out;
}

export function journalPlan(root = rootDir, { target = 'latest' } = {}) {
  if (target === 'latest') {
    readJournalAudit(root); // retain validation of both older immutable publications
    return journalFieldRolePlan(root);
  }
  if (target === 'journal9') {
    readJournalAudit(root);
    return journalSuccessorPlan(root);
  }
  if (target !== 'PR339') throw Error('Unknown journal history target');
  const audit = readJournalAudit(root);
  return [...Object.keys(audit.tables), null].map(table => {
    const file = table ? 'normalized_data/' + table + '.csv' : audit.bibliography.file;
    const before = fs.readFileSync(path.join(root, file));
    const projected = fs.existsSync(path.join(root,'data/source_audits/pending-eight-integration-2026-12-27.json')) && table ? projectPendingEightFile(file,before,table==='insects'?'baseline':'atlas-journal10-current-rebase',{root}) : before;
    let historical=table ? projected : beforeButterflyLarvaeRaw(file, projected);
    if(table&&fs.existsSync(path.join(root,'data/source_audits/journal-field-role-review-2026-12-27.json'))){
      historical=projectJournalFieldRolePriorRaw(historical,table,{root,strict:false});
      historical=projectJournalSuccessorPriorRaw(historical,table,{root,strict:false});
      historical=journalSnapshot(historical,table,audit);
    }
    const transformed=transform(historical,audit,table,false,true);
    // A verified newer version stays live. Historical reconstruction is read-only.
    const after=projected!==before||historical!==before?before:transformed;
    return { file, before, after };
  });
}

export function journalSnapshot(input, table, audit) {
  if (table === 'hostplants') input = replayPlantNames(input, { reverse: true, strict: false });
  return projectEsakiiPriorRaw(input, table, prior => sha(prior) === audit.tables[table].after_sha256);
}

export function projectJournalPriorRaw(input, table, { root = rootDir, strict = false } = {}) {
  if(fs.existsSync(path.join(root,'data/source_audits/pending-eight-integration-2026-12-27.json'))){input=projectPendingEightFile('normalized_data/'+table+'.csv',input,table==='insects'?'baseline':'atlas-journal10-current-rebase',{root});}
  input = projectJournalFieldRolePriorRaw(input, table, {root, strict:false});
  input = projectJournalSuccessorPriorRaw(input, table, {root, strict:false});
  const audit=readJournalAudit(root);
  return transform(journalSnapshot(input,table,audit),audit,table,true,strict);
}

export function projectJournalPriorBib(file, input, { root = rootDir, strict = false } = {}) {
  input = beforeButterflyLarvaeRaw(file, input);
  const audit = readJournalAudit(root);
  return file === audit.bibliography.file ? transform(input, audit, null, true, strict) : input;
}

export function projectJournalPriorRows(input, table, { root = rootDir, strict = false } = {}) {
  if(fs.existsSync(path.join(root,'data/source_audits/pending-eight-integration-2026-12-27.json')))input=projectPendingEightRows(input,table,{root});
  input = projectJournalFieldRolePriorRows(input, table, {root, strict:false});
  input = projectJournalSuccessorPriorRows(input, table, {root, strict:false});
  const current = readJournalAudit(root).tables[table];
  if (!current || !current.rows.length) return input;
  if (table === 'hostplants') input = projectPlantNamePriorRows(input, root);
  input = projectEsakiiPriorRows(input, table, prior => rowDigest(prior) === current.after_rows_sha256);
  const digest = rowDigest(input);
  const file = digest === current.published?.after_rows_sha256 ? current.published : current;
  if (input.length === file.after_count && digest === file.after_rows_sha256) {
    const edits = new Map(file.rows.map(r => [r.id, r]));
    const prior = input.flatMap(row => {
      const change = edits.get(row[file.id_key]);
      if (!change) return [row];
      if (!isDeepStrictEqual(row, change.after)) throw new Error('Unexpected journal row: ' + change.id);
      return change.before ? [change.before] : [];
    });
    if (rowDigest(prior) !== file.before_rows_sha256) throw new Error('Unexpected prior journal rows');
    return prior;
  }
  if (strict && (input.length !== file.before_count || digest !== file.before_rows_sha256)) {
    throw new Error('Unexpected journal source rows: ' + table);
  }
  return input;
}

export function projectJournalPriorBibEntry(entry, { root = rootDir } = {}) {
  const patch = readJournalAudit(root).sources.find(s => s.mode === 'extend' && s.entry.key === entry?.key);
  if (!patch || isDeepStrictEqual(entry, patch.prior_entry)) return entry;
  if (!isDeepStrictEqual(entry, patch.entry)) throw new Error('Unexpected journal page links: ' + entry.key);
  return patch.prior_entry;
}

// Archived tests read exactly the pre-journal revision for the files they pin.
// The live CSV mirrors and full journal successor are verified separately.
export function projectJournalPriorFile(file, bytes) {
  const table = /^(?:normalized_data|public)\/(hostplants|general_notes|insects)\.csv$/.exec(file);
  if (table) return projectJournalPriorRaw(bytes, table[1], { strict: true });
  if (file === 'src/utils/bibliographySupplement.js') {
    return projectJournalPriorBib(file, bytes, { strict: true });
  }
  return projectPendingEightFile(file,bytes);
}
