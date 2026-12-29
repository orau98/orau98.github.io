import { beforeButterflyLarvaeRaw } from './shirozuHara.mjs';
import {projectThreeSourceRoleRaw,projectThreeSourceRoleRows} from './threeSourceRoleHistory.mjs';
import {projectKanagawaPriorBib} from './kanagawaArchiveLinkHistory.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import Papa from 'papaparse';

const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const FILE='data/source_audits/pending-eight-integration-2026-12-27.json';
const BRIDGE_FILE='data/source_audits/pending-eight-upstream-bridge-2026-12-28.json';
const BRIDGE_DIGEST='5177df7b82b46cd42b5d4dcfe8b6103ebde45b38e2c4a3a17ae25905d06a239f';
const DIGEST='44bcf724a8f1604a63deb6ec5288e8a51b0e41f093e91e10d6b131d392eea487';
const sha=x=>createHash('sha256').update(x).digest('hex');
const req=(ok,msg)=>{if(!ok)throw Error('Pending eight exact history: '+msg);};
const rowDigest=rows=>sha(JSON.stringify(rows.map(r=>Object.fromEntries(Object.keys(r).sort().map(k=>[k,r[k]])))));
const split=s=>s.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
let cached, bridgeCached;
export function readPendingEightBridge(root=ROOT){
  const file=path.join(root,BRIDGE_FILE);
  if(!fs.existsSync(file))return null; // original archived fixtures predate this bridge
  if(path.resolve(root)===path.resolve(ROOT)&&bridgeCached)return bridgeCached;
  const bytes=fs.readFileSync(file);req(sha(bytes)===BRIDGE_DIGEST,'exact upstream bridge seal');
  const b=JSON.parse(bytes);req(b.oldFrozenSHA===DIGEST&&b.currentPin==='845d63b17627cc39b9d087ee29f2add9fd9714cc'&&b.currentManifestSHA==='55dffc05be49e09b61bc3159aca764da851dd9cdcd535f80933b89c52de2566b','bridge pins');
  req(Object.keys(b.files).length===4,'bridge scope');
  const old=readPendingEight(root);
  for(const [file,e] of Object.entries(b.files))req(old.files[file]?.after_sha===e.beforeSHA&&old.files[file]?.after_rows_sha===e.beforeRowSHA,'bridge historical endpoint '+file);
  if(path.resolve(root)===path.resolve(ROOT))bridgeCached=b;
  return b;
}
const REBASED_FILE='data/source_audits/pending-eight-845d63b-rebase-2026-12-28.json';
const REBASED_DIGEST='55dffc05be49e09b61bc3159aca764da851dd9cdcd535f80933b89c52de2566b';
let rebasedCached;
export function readPendingRebased(root=ROOT){
  if(path.resolve(root)===path.resolve(ROOT)&&rebasedCached)return rebasedCached;
  const bytes=fs.readFileSync(path.join(root,REBASED_FILE));req(sha(bytes)===REBASED_DIGEST,'exact 845d rebase fixture');const d=JSON.parse(bytes);
  req(d.parent==='845d63b17627cc39b9d087ee29f2add9fd9714cc'&&d.priorManifestSHA===DIGEST&&d.order.length===9&&d.scope.hostplants_modify===8,'rebase scope and prior seal');
  if(path.resolve(root)===path.resolve(ROOT))rebasedCached=d;return d;
}
// Reconstruct the current upstream predecessor, not the archived 1c snapshot.
export function projectPendingRebasedFile(file,input,{root=ROOT,strict=true,liveOnly=false}={}){
  input=projectThreeSourceRoleRaw(file,input,{root});
  const e=readPendingRebased(root).files[file];if(!e)return input;
  const h=sha(input);if(h===e.before_sha&&!liveOnly)return input;
  if(h!==e.after_sha){if(strict)throw Error('Unexpected exact rebased file '+file);return input;}
  const l=split(input.toString('utf8'));
  for(const x of [...e.edits].reverse()){
    req(isDeepStrictEqual(l.slice(x.afterAt,x.afterAt+x.after.length),x.after),'rebased physical line mismatch '+file);
    l.splice(x.afterAt,x.after.length,...x.before);
  }
  const out=l.join('');req(sha(out)===e.before_sha,'rebased exact 845d endpoint '+file);
  return Buffer.isBuffer(input)?Buffer.from(out):out;
}
export function projectPendingLatestFile(file,input,{root=ROOT,strict=false}={}){
  input=projectThreeSourceRoleRaw(file,input,{root});
  const e=readPendingEightBridge(root)?.files[file];if(!e)return input;
  const h=sha(input);if(h===e.beforeSHA)return input;
  if(h!==e.afterSHA){if(strict)throw Error('Unexpected exact latest bridge file '+file);return input;}
  const lines=split(input.toString('utf8'));
  for(const x of [...e.edits].reverse()){
    req(isDeepStrictEqual(lines.slice(x.afterAt,x.afterAt+x.after.length),x.after),'bridge physical line mismatch '+file);
    lines.splice(x.afterAt,x.after.length,...x.before);
  }
  const out=lines.join('');req(sha(out)===e.beforeSHA,'bridge exact historical bytes '+file);
  return Buffer.isBuffer(input)?Buffer.from(out):out;
}
export function projectPendingLatestRows(input,table,{root=ROOT,strict=false}={}){
  input=projectThreeSourceRoleRows(input,table,{root});
  const file='normalized_data/'+table+'.csv';const e=readPendingEightBridge(root)?.files[file];if(!e)return input;
  const d=rowDigest(input);if(d===e.beforeRowSHA&&input.length===e.beforeRows)return input;
  if(d!==e.afterRowSHA||input.length!==e.afterRows){if(strict)throw Error('Unexpected exact latest bridge rows '+file);return input;}
  const keys=Object.keys(input[0]),out=[...input];
  for(const x of [...e.edits].reverse()){
    req(x.afterAt>0,'bridge must preserve header');const at=x.afterAt-1;
    req(isDeepStrictEqual(out.slice(at,at+x.after.length),x.after.map(line=>rowFromLine(line,keys))),'bridge ordered row mismatch '+file);
    out.splice(at,x.after.length,...x.before.map(line=>rowFromLine(line,keys)));
  }
  req(out.length===e.beforeRows&&rowDigest(out)===e.beforeRowSHA,'bridge historical row digest '+file);return out;
}

export function readPendingEight(root=ROOT){
  if(path.resolve(root)===path.resolve(ROOT)&&cached)return cached;
  const b=fs.readFileSync(path.join(root,FILE));req(sha(b)===DIGEST,'aggregate seal');
  const f=JSON.parse(b);
  req(f.parent==='1c67caafb0881bf74c261fb831c11b38bdbd6878'&&f.order.length===8,'exact parent and stage count');
  for(const [file,n] of Object.entries({'normalized_data/insects.csv':21,'normalized_data/hostplants.csv':7,'normalized_data/general_notes.csv':3,'normalized_data/plant_species_identification.csv':1}))req(f.files[file].edits.length===n,'exact data scope '+file);
  if(path.resolve(root)===path.resolve(ROOT))cached=f;
  return f;
}
function restore(input,entry,source) {
  const text=input.toString('utf8'),lines=split(text);
  if(source==='baseline')return text;
  const e=source==='combined'?entry.edits:entry.solo[source].edits;
  let delta=0;const inverse=e.map(x=>{const afterAt=x.at+delta;delta+=x.after.length-x.before.length;return {...x,afterAt};});
  for(const x of inverse.reverse()){
    req(isDeepStrictEqual(lines.slice(x.afterAt,x.afterAt+x.after.length),x.after),'physical line mismatch');
    lines.splice(x.afterAt,x.after.length,...x.before);
  }
  const prior=lines.join('');req(sha(prior)===entry.before_sha,'whole inverse bytes');return prior;
}
function forward(prior,entry,target){
  if(target==='baseline'||!entry.solo[target])return prior;
  const lines=split(prior),spec=entry.solo[target];
  for(const x of [...spec.edits].reverse()){
    req(isDeepStrictEqual(lines.slice(x.at,x.at+x.before.length),x.before),'prior line mismatch');
    lines.splice(x.at,x.before.length,...x.after);
  }
  const out=lines.join('');req(sha(out)===spec.sha,'whole solo bytes');return out;
}
function identify(entry,h){
  if(h===entry.after_sha)return 'combined';
  if(h===entry.before_sha)return 'baseline';
  return Object.keys(entry.solo).find(s=>h===entry.solo[s].sha);
}
// Strict source is mandatory for the live combined→solo view. Historical composition
// passes only an unrecognized older snapshot to the existing immutable strict guard.
export function projectPendingEightFile(file,input,target='baseline',{root=ROOT,strict=false,liveOnly=false}={}){
  if(file==='src/utils/bibliographySupplement.js')return beforeButterflyLarvaeRaw(file,input);
  if(file==='src/utils/bibliography.js')return projectKanagawaPriorBib(input);
  const entry=readPendingEight(root).files[file];if(!entry)return input;
  input=projectPendingLatestFile(file,input,{root});
  const source=identify(entry,sha(input));
  if(!source||liveOnly&&source!=='combined'){
    if(strict)throw Error('Unexpected pending eight exact file '+file);
    return input;
  }
  if(source===target)return input;
  const out=forward(restore(input,entry,source),entry,target);
  return Buffer.isBuffer(input)?Buffer.from(out):out;
}
export function readPendingEightSolo(file,input,stage,{root=ROOT}={}){
  req(readPendingEight(root).order.includes(stage),'unknown solo stage');
  return projectPendingEightFile(file,input,stage,{root,strict:true,liveOnly:true});
}
function rowFromLine(line,keys){
  const v=Papa.parse(line,{skipEmptyLines:true});
  req(v.errors.length===0&&v.data.length===1&&v.data[0].length===keys.length,'row parse');
  return Object.fromEntries(keys.map((k,i)=>[k,v.data[0][i]]));
}
export function projectPendingEightRows(input,table,{root=ROOT,strict=false}={}){
  input=projectPendingLatestRows(input,table,{root});
  if(table!=='insects')return input;
  const f=readPendingEight(root).files['normalized_data/insects.csv'],h=rowDigest(input);
  if(h===f.before_rows_sha&&input.length===f.before_rows)return input;
  const solo=Object.keys(f.solo).find(k=>f.solo[k].rows_sha===h&&f.solo[k].rows_count===input.length);
  const e=h===f.after_rows_sha&&input.length===f.after_rows?f.edits:solo?f.solo[solo].edits:null;
  if(!e){if(strict)throw Error('Unexpected pending eight exact rows');return input;}
  const keys=Object.keys(input[0]),prior=[...input];let delta=0;
  const inverse=e.map(x=>{const afterAt=x.at-1+delta;delta+=x.after.length-x.before.length;return {...x,afterAt};});
  for(const x of inverse.reverse()){
    req(isDeepStrictEqual(prior.slice(x.afterAt,x.afterAt+x.after.length),x.after.map(s=>rowFromLine(s,keys))),'current row mismatch');
    prior.splice(x.afterAt,x.after.length,...x.before.map(s=>rowFromLine(s,keys)));
  }
  req(rowDigest(prior)===f.before_rows_sha&&prior.length===f.before_rows,'whole prior row digest');return prior;
}
