import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const AUDIT = 'data/source_audits/seven-residual-taxonomy-2026-12-27.json';
const DIGEST = '58fd8b4931d9a9f5bd449e02a4f3c48b3d1e2ad699b0f74f2509a260001569c5';
const sha = x => createHash('sha256').update(x).digest('hex');
const sorted = r => Object.fromEntries(Object.keys(r).sort().map(k => [k, r[k]]));
const rowSha = r => sha(JSON.stringify(sorted(r)));
const digest = rs => sha(JSON.stringify(rs.map(sorted)));
const req = (ok, message) => { if (!ok) throw Error('Residual taxonomy 7: ' + message); };
const expected = {
  'species-0309': ['subfamily','subfamily_jp','tribe','tribe_jp'],
  'species-0344': ['subfamily','subfamily_jp','tribe','tribe_jp'],
  'species-1020': ['genus','author','scientific_name','synonyms'],
  'species-1021': ['genus','author','scientific_name','synonyms'],
  'species-1024': ['genus','author','scientific_name','synonyms'],
  'species-1025': ['genus','author','scientific_name','synonyms'],
  'species-1027': ['species','author','year','scientific_name','synonyms'],
};
export function readResidualTaxonomy7(root = ROOT) {
  const bytes = fs.readFileSync(path.join(root, AUDIT));
  req(sha(bytes) === DIGEST, 'sealed audit');
  const f = JSON.parse(bytes);
  req(f.insects.rows.length === 7 && new Set(f.insects.rows.map(r => r.id)).size === 7, 'exact scope');
  for (const r of f.insects.rows) {
    req(Object.hasOwn(expected,r.id) && r.before.insect_id === r.id && r.after.insect_id === r.id, 'stable owner');
    req(isDeepStrictEqual(Object.keys(r.before).filter(k => r.before[k] !== r.after[k]).sort(), [...expected[r.id]].sort()), 'field scope');
    req(rowSha(r.before) === r.before_sha && rowSha(r.after) === r.after_sha, 'row digest');
    req(sha(r.original_text) === r.original_line_sha && sha(r.corrected_text) === r.corrected_line_sha, 'line digest');
  }
  return f;
}
export function projectResidualTaxonomy7Raw(input, table, { root = ROOT, strict = false } = {}) {
  if (table !== 'insects') return input;
  const f = readResidualTaxonomy7(root).insects, h = sha(input);
  if (h === f.before_sha256) return input;
  if (h !== f.after_sha256) { if (strict) throw Error('Unexpected residual taxonomy 7 raw'); return input; }
  const lines = input.toString('utf8').match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
  req(lines.length === f.count + 1, 'whole line count');
  for (const r of f.rows) { req(lines[r.index] === r.corrected_text, 'unique exact line ' + r.id); lines[r.index] = r.original_text; }
  const prior = lines.join('');
  req(sha(prior) === f.before_sha256, 'exact whole-byte inverse');
  return Buffer.isBuffer(input) ? Buffer.from(prior) : prior;
}
export function projectResidualTaxonomy7Rows(input, table, { root = ROOT, strict = false } = {}) {
  if (table !== 'insects') return input;
  const f = readResidualTaxonomy7(root).insects, h = digest(input);
  if (input.length === f.count && h === f.before_rows_sha256) return input;
  if (input.length !== f.count || h !== f.after_rows_sha256) { if (strict) throw Error('Unexpected residual taxonomy 7 rows'); return input; }
  const inverse = new Map(f.rows.map(r => [r.id,r]));
  const prior = input.map(row => {
    const x = inverse.get(row.insect_id);
    if (!x) return row;
    req(isDeepStrictEqual(row,x.after), 'exact current owner ' + x.id);
    return x.before;
  });
  req(digest(prior) === f.before_rows_sha256, 'exact whole-row inverse');
  return prior;
}
export function projectResidualTaxonomy7Technical(file,input,{root=ROOT,strict=false}={}) {
  const f=readResidualTaxonomy7(root).technical[file];
  if (!f) return input;
  const h=sha(input);
  if(h===f.before_sha256)return input;
  if(h!==f.after_sha256){if(strict)throw Error('Unexpected residual taxonomy 7 technical');return input;}
  const b=Buffer.from(input),ins=Buffer.from(f.inserted_text);
  req(sha(ins)===f.inserted_sha256 && b.subarray(f.offset,f.offset+ins.length).equals(ins),'exact technical insertion');
  const prior=Buffer.concat([b.subarray(0,f.offset),b.subarray(f.offset+ins.length)]);
  req(sha(prior)===f.before_sha256,'exact technical inverse');
  return Buffer.isBuffer(input)?prior:prior.toString('utf8');
}
