import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const FILE = 'data/source_audits/scolytinae-two-synonym-retirements-2026-12-27.json';
const sha = x => createHash('sha256').update(x).digest('hex');
const ordered = row => Object.fromEntries(Object.keys(row).sort().map(k => [k,row[k]]));
const rowsSha = rows => sha(JSON.stringify(rows.map(ordered)));
const rowSha = row => sha(JSON.stringify(ordered(row)));
const req = (ok, reason) => { if (!ok) throw Error('Scolytinae 2 retirement: '+reason); };
const approved = new Map([['species-SC240','species-SC278'],['species-SC290','species-SC279']]);
export function readScolytinae2Audit(root=ROOT) {
  const bytes=fs.readFileSync(path.join(root,FILE));
  req(sha(bytes)==='a4292892b95f47ef06aa30903a49b58b095bb166819ff7b3085dd6dc77ffdefe','sealed audit');
  const f=JSON.parse(bytes),t=f.table;
  req(t.before_count===10073&&t.after_count===10071&&t.retired.length===2&&t.owners.length===2,'exact count');
  for(const old of t.retired){
    const owner=t.owners.find(o=>o.id===old.owner_id);
    req(approved.get(old.id)===old.owner_id&&owner?.retired_id===old.id,'exact owner');
    req(old.before.insect_id===old.id&&owner.before.insect_id===owner.id&&owner.after.insect_id===owner.id,'ID');
    req([old,owner].every(r=>r.H.length===0&&r.N.length===0),'no related evidence');
    req(rowSha(old.before)===old.before_sha256&&rowSha(owner.before)===owner.before_sha256&&rowSha(owner.after)===owner.after_sha256,'row digests');
    req(sha(old.line)===old.line_sha256&&sha(owner.before_line)===owner.before_line_sha256&&sha(owner.after_line)===owner.after_line_sha256,'line digests');
    req(isDeepStrictEqual(Object.keys(owner.before).filter(k=>owner.before[k]!==owner.after[k]).sort(),['other_names','synonyms']),'two alias fields only');
    req(owner.after.other_names===old.before.japanese_name&&owner.after.synonyms.split('; ').includes(old.before.scientific_name),'retained former names');
  }
  req(f.redirects.length===8&&f.survivorRoutes.length===8&&new Set(f.redirects.map(r=>r.route)).size===8,'exact observed routes');
  for(const r of f.redirects) {
    req(r.oldHttp===200&&approved.get(r.oldId)===r.targetId,'observed route and owner');
    req(r.outputPath===(r.route.endsWith('/')?r.route+'index.html':r.route),'output route');
    req(r.canonical==='https://orau98.github.io'+r.target,'exact canonical origin');
    const survivors=f.survivorRoutes.filter(s=>s.id===r.targetId&&s.locale===r.locale);
    req(survivors.length===2&&survivors.every(s=>s.http===200&&s.canonical===r.canonical&&!s.robots.includes('noindex')),'observed surviving canonical and meta');
  }
  return f;
}
// In-memory historical projection only; a whole-file SHA is mandatory.
export function projectScolytinae2PriorRaw(input,table,{root=ROOT,strict=false}={}){
  if(table!=='insects')return input;
  const h=sha(input);
  if(h==='45e3494e53a6227e416b0d63e1c3bb19e3f8b4ca1606bc4d0a47cc0539941f3f')return input;
  if(h!=='af1e1f82a21b6fac099112d04c80d13d0ac764698979d0daf35c8256a757da9e'){
    if(strict)throw Error('Unexpected Scolytinae 2 raw successor');
    return input;
  }
  const f=readScolytinae2Audit(root).table,lines=input.toString('utf8').match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
  req(lines.length===f.after_count+1&&lines.every(l=>l.endsWith('\r\n')),'line count/CRLF');
  for(const o of f.owners){
    const at=lines.indexOf(o.after_line);
    req(at>=0&&lines.lastIndexOf(o.after_line)===at,'unique owner line');
    lines[at]=o.before_line;
  }
  for(const r of [...f.retired].sort((a,b)=>a.index-b.index))lines.splice(r.index,0,r.line);
  const prior=lines.join('');
  req(sha(prior)===f.before_sha256,'whole inverse raw digest');
  return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
export function projectScolytinae2PriorRows(input,table,{root=ROOT,strict=false}={}){
  if(table!=='insects')return input;
  if(input.length!==10071&&input.length!==10073){if(strict)throw Error('Unexpected Scolytinae 2 row count');return input;}
  if(!fs.existsSync(path.join(root,FILE))){if(strict)throw Error('Missing Scolytinae 2 audit');return input;}
  const f=readScolytinae2Audit(root).table,h=rowsSha(input);
  if(input.length===f.before_count&&h===f.before_rows_sha256)return input;
  if(input.length!==f.after_count||h!==f.after_rows_sha256){if(strict)throw Error('Unexpected Scolytinae 2 row successor');return input;}
  const prior=[...input];
  for(const o of f.owners){
    const at=prior.findIndex(r=>r.insect_id===o.id);
    req(at>=0&&isDeepStrictEqual(prior[at],o.after),'exact owner row');
    prior[at]=o.before;
  }
  for(const r of [...f.retired].sort((a,b)=>a.index-b.index))prior.splice(r.index-1,0,r.before);
  req(rowsSha(prior)===f.before_rows_sha256,'whole inverse row digest');
  return prior;
}
