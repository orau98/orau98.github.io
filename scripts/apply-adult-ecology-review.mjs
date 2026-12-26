// 再現用。監査時の4ファイルが同一の版で揃う場合だけ処理する。
// 公開用CSVの生成は npm run sync:public-insects で行う。
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Papa from 'papaparse';
import { readAdultEcologyAudit } from './lib/adultEcologyHistory.mjs';

const rootDir = fileURLToPath(new URL('../', import.meta.url));
const names = {
  insects: 'insects.csv',
  general_notes: 'general_notes.csv',
  hostplants: 'hostplants.csv',
  display: 'general_note_display_revisions.json',
};
const keys = Object.keys(names);
const hash = text => createHash('sha256').update(text).digest('hex');

function reviseCsv(text, manifest) {
  const lines = text.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
  if (lines.length !== manifest.before_count + 1) throw new Error('Unexpected CSV line count');
  const encode = row => Papa.unparse([Object.values(row)]) + '\r\n';
  for (const { rows } of manifest.reviews) {
    for (const { before_index: index, before, after } of rows) {
      if (!before) {
        lines.push(encode(after));
      } else {
        if (lines[index] !== encode(before)) throw new Error('Unexpected source row ' + (before.record_id || before.insect_id));
        lines[index] = after ? encode(after) : '';
      }
    }
  }
  return lines.join('');
}

export function renderAdultEcology(input, root = rootDir) {
  const audit = readAdultEcologyAudit(root);
  const matches = (files, edition) => hash(files.insects) === audit.insects[edition + '_sha256']
    && hash(files.general_notes) === audit[edition + '_sha256']
    && hash(files.hostplants) === audit.hosts[edition + '_sha256']
    && hash(files.display) === audit[edition + '_display_sha256'];
  if (matches(input, 'after')) return input;
  if (!matches(input, 'before')) throw new Error('Mixed or unknown review inputs');
  const display = JSON.parse(input.display);
  for (const { record_id: id } of audit.superseded_display) delete display[id];
  for (const { before, after } of audit.display_reviews) {
    display[before.record_id] = [Object.values(before).slice(1), after.map(row => Object.values(row))];
  }
  const result = {
    insects: reviseCsv(input.insects, audit.insects),
    general_notes: reviseCsv(input.general_notes, audit),
    hostplants: reviseCsv(input.hostplants, audit.hosts),
    display: JSON.stringify(display, null, 2) + '\n',
  };
  if (!matches(result, 'after')) throw new Error('Review output digest mismatch');
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = process.argv[2] || '--check';
  if (!['--check', '--write'].includes(mode) || process.argv.length > 3) {
    throw new Error('Use --check or --write');
  }
  const file = key => path.join(rootDir, 'normalized_data', names[key]);
  const input = Object.fromEntries(keys.map(key => [key, readFileSync(file(key), 'utf8')]));
  const reviewed = renderAdultEcology(input);
  if (input === reviewed) {
    console.log('Already applied and verified.');
  } else if (mode === '--write') {
    for (const key of keys) writeFileSync(file(key), reviewed[key]);
    for (const key of keys) {
      if (readFileSync(file(key), 'utf8') !== reviewed[key]) throw new Error('Readback failed ' + key);
    }
    console.log('Applied and verified. Run npm run sync:public-insects.');
  } else {
    console.log('Verified changes. Use --write to apply.');
  }
}
