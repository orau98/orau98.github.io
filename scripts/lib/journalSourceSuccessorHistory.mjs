import {projectPendingEightFile} from './pendingEightHistory.mjs';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import Papa from 'papaparse';

const rootDir = fileURLToPath(new URL('../../', import.meta.url));
const sha = x => createHash('sha256').update(x).digest('hex');
const ordered = r => Object.fromEntries(Object.keys(r).sort().map(k => [k, r[k]]));
const digest = rows => sha(JSON.stringify(rows.map(ordered)));
const fixturePath = 'data/source_audits/journal-source-rereview-2026-12-27.json';
const fixtureSHA = 'f6480011b1d3a9fdeac900b697f5f0733af1393b2bb9c82d3bbacbc30fcf9424';

export function readJournalSuccessor(root = rootDir) {
  const bytes = fs.readFileSync(path.join(root, fixturePath));
  if (sha(bytes) !== fixtureSHA) throw Error('Unexpected journal successor audit digest');
  const audit = JSON.parse(bytes);
  for (const [table, t] of Object.entries(audit.tables)) {
    const allowed = table === 'hostplants' ? ['notes', 'observation_type', 'plant_part'] : ['content'];
    if (t.beforeCount !== t.afterCount || t.changes.length !== (table === 'hostplants' ? 6 : 3) ||
        new Set(t.changes.map(r => r.id)).size !== t.changes.length ||
        new Set(t.changes.map(r => r.index)).size !== t.changes.length) throw Error('Unexpected journal successor scope');
    for (const r of t.changes) {
      const fields = Object.keys(r.before).filter(k => r.before[k] !== r.after[k]).sort();
      if (!isDeepStrictEqual(Object.keys(r.before).sort(), Object.keys(r.after).sort()) ||
          !isDeepStrictEqual(fields, [...r.changedFields].sort()) ||
          !fields.every(k => allowed.includes(k)) ||
          r.before.record_id !== r.id || r.after.record_id !== r.id ||
          r.rowSHA !== sha(JSON.stringify(ordered(r.before))) ||
          r.afterRowSHA !== sha(JSON.stringify(ordered(r.after))) ||
          !r.reason || !r.printedPage || !r.pdfPages.length || !r.sourceSHA ||
          r.beforeLine !== Papa.unparse([t.fields.map(k => r.before[k])]) + '\r\n' ||
          r.afterLine !== Papa.unparse([t.fields.map(k => r.after[k])]) + '\r\n') {
        throw Error('Unexpected journal successor evidence: ' + r.id);
      }
    }
  }
  return audit;
}

function editRows(input, t, reverse, strict) {
  const from = reverse ? t.orderedAfterSHA : t.orderedBeforeSHA;
  const to = reverse ? t.orderedBeforeSHA : t.orderedAfterSHA;
  const d = digest(input);
  if (input.length === t.beforeCount && d === to) return input;
  if (input.length !== t.beforeCount || d !== from) {
    if (strict) throw Error('Unexpected journal successor rows');
    return input;
  }
  const changes = new Map(t.changes.map(r => [r.index, r]));
  const out = input.map((r, i) => {
    const c = changes.get(i);
    if (!c) return r;
    if (!isDeepStrictEqual(r, reverse ? c.after : c.before)) throw Error('Unexpected journal successor row: ' + c.id);
    return reverse ? c.before : c.after;
  });
  if (digest(out) !== to) throw Error('Unexpected journal successor output rows');
  return out;
}

function editRaw(input, t, reverse, strict) {
  const from = reverse ? t.afterSHA : t.beforeSHA;
  const to = reverse ? t.beforeSHA : t.afterSHA;
  const d = sha(input);
  if (d === to) return input;
  // An unknown pre-stage state is handled by the earlier history layer, not accepted here.
  if (d !== from) {
    if (strict) throw Error('Unexpected journal successor raw');
    return input;
  }
  let text = input.toString('utf8');
  for (const r of t.changes) {
    const [a,b] = reverse ? [r.afterLine,r.beforeLine] : [r.beforeLine,r.afterLine];
    if (text.split(a).length !== 2) throw Error('Unexpected journal successor physical line: ' + r.id);
    text = text.replace(a,b);
  }
  if (sha(text) !== to) throw Error('Unexpected journal successor raw output');
  const parsed = Papa.parse(input.toString('utf8'), { header:true, skipEmptyLines:true });
  const actual = Papa.parse(text, { header:true, skipEmptyLines:true });
  if (parsed.errors.length || actual.errors.length ||
      digest(editRows(parsed.data,t,reverse,true)) !== digest(actual.data)) throw Error('Unexpected journal successor ordered output');
  return Buffer.isBuffer(input) ? Buffer.from(text) : text;
}

export function projectJournalSuccessorPriorRaw(input, table, {root=rootDir,strict=true}={}) {
  const t=readJournalSuccessor(root).tables[table];
  return t ? editRaw(input,t,true,strict) : input;
}
export function projectJournalSuccessorPriorRows(input, table, {root=rootDir,strict=true}={}) {
  const t=readJournalSuccessor(root).tables[table];
  return t ? editRows(input,t,true,strict) : input;
}

// Entire current successor cohort must be on the same side, including mirrors.
// This is not a generic mutation mechanism and never writes files.
export function journalSuccessorPlan(root = rootDir) {
  const audit=readJournalSuccessor(root);
  for (const [file, expected] of Object.entries(audit.protected)) {
    if (sha(fs.existsSync(path.join(root,'data/source_audits/pending-eight-integration-2026-12-27.json'))&&file.endsWith('/insects.csv')?projectPendingEightFile(file,fs.readFileSync(path.join(root,file)),'baseline',{root}):fs.readFileSync(path.join(root,file))) !== expected) throw Error('Unexpected journal protected file: '+file);
  }
  const states=new Set();
  const plan=[];
  for(const [table,t] of Object.entries(audit.tables)) {
    for(const dir of ['normalized_data','public']) {
      const file=dir+'/'+table+'.csv';
      const before=fs.readFileSync(path.join(root,file));
      const h=sha(before);
      if(h!==t.beforeSHA && h!==t.afterSHA) throw Error('Unexpected journal successor input: '+file);
      states.add(h===t.beforeSHA?'prior':'current');
      const after=editRaw(before,t,false,true);
      plan.push({file,before,after});
    }
  }
  if(states.size!==1) throw Error('Mixed journal successor cohort');
  return plan;
}
