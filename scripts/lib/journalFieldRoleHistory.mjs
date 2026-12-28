import {projectPendingEightFile} from './pendingEightHistory.mjs';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import Papa from 'papaparse';
import {readJournalSuccessor} from './journalSourceSuccessorHistory.mjs';

const rootDir=fileURLToPath(new URL('../../',import.meta.url));
const sha=x=>createHash('sha256').update(x).digest('hex');
const sorted=r=>Object.fromEntries(Object.keys(r).sort().map(k=>[k,r[k]]));
const digest=rows=>sha(JSON.stringify(rows.map(sorted)));
const fixturePath='data/source_audits/journal-field-role-review-2026-12-27.json';
const expected='217c31e715bbc0f0e680ab53a8e1434f2d7e733e625c881bf1bcf7bee0337e87';
export function readJournalFieldRole(root=rootDir){
  const bytes=fs.readFileSync(path.join(root,fixturePath));
  if(sha(bytes)!==expected) throw Error('Unexpected journal field role digest');
  const f=JSON.parse(bytes),r=f.change;
  const prior=readJournalSuccessor(root).tables.hostplants;
  const fields=Object.keys(r.before).filter(k=>r.before[k]!==r.after[k]).sort();
  const line=row=>Papa.unparse([f.fields.map(k=>row[k])])+'\r\n';
  if(f.beforeSHA!==prior.afterSHA || f.orderedBeforeSHA!==prior.orderedAfterSHA ||
    f.beforeCount!==prior.afterCount || f.afterCount!==f.beforeCount ||
    !isDeepStrictEqual(Object.keys(r.before).sort(),Object.keys(r.after).sort()) ||
    !isDeepStrictEqual(fields,['notes','observation_type']) ||
    r.before.record_id!=='host-journal-sanin-20278-01' || r.after.record_id!==r.before.record_id ||
    r.before.insect_id!=='species-20278' || r.before.observation_type!=='野外（国内）' || r.after.observation_type!=='摂食未確認' ||
    r.beforeRowSHA!==sha(JSON.stringify(sorted(r.before))) || r.afterRowSHA!==sha(JSON.stringify(sorted(r.after))) ||
    r.beforeLine!==line(r.before) || r.afterLine!==line(r.after) ||
    f.protectedRows.length!==2 || !f.protectedRows.every(p=>p.rowSHA===sha(JSON.stringify(sorted(p.row))))) {
    throw Error('Unexpected journal field role evidence');
  }
  return f;
}
function rows(input,f,reverse,strict){
  const from=reverse?f.orderedAfterSHA:f.orderedBeforeSHA,to=reverse?f.orderedBeforeSHA:f.orderedAfterSHA;
  const h=digest(input),r=f.change;
  if(input.length===f.beforeCount && h===to)return input;
  if(input.length!==f.beforeCount || h!==from){if(strict)throw Error('Unexpected journal field role rows');return input;}
  if(!isDeepStrictEqual(input[r.index],reverse?r.after:r.before) ||
    !f.protectedRows.every(p=>isDeepStrictEqual(input[p.index],p.row)))throw Error('Unexpected journal field role vector');
  const out=input.map((row,i)=>i===r.index?(reverse?r.before:r.after):row);
  if(digest(out)!==to)throw Error('Unexpected journal field role row output');
  return out;
}
function raw(input,f,reverse,strict){
  const from=reverse?f.afterSHA:f.beforeSHA,to=reverse?f.beforeSHA:f.afterSHA;
  const h=sha(input),r=f.change;
  if(h===to)return input;
  if(h!==from){if(strict)throw Error('Unexpected journal field role raw');return input;}
  const text=input.toString('utf8');
  const [a,b]=reverse?[r.afterLine,r.beforeLine]:[r.beforeLine,r.afterLine];
  if(text.split(a).length!==2)throw Error('Unexpected journal field role physical line');
  const out=text.replace(a,b);
  if(sha(out)!==to)throw Error('Unexpected journal field role output');
  const x=Papa.parse(text,{header:true,skipEmptyLines:true}),y=Papa.parse(out,{header:true,skipEmptyLines:true});
  if(x.errors.length||y.errors.length||digest(rows(x.data,f,reverse,true))!==digest(y.data))throw Error('Unexpected field role ordered output');
  return Buffer.isBuffer(input)?Buffer.from(out):out;
}
export function projectJournalFieldRolePriorRaw(input,table,{root=rootDir,strict=true}={}){
  return table==='hostplants'?raw(input,readJournalFieldRole(root),true,strict):input;
}
export function projectJournalFieldRolePriorRows(input,table,{root=rootDir,strict=true}={}){
  return table==='hostplants'?rows(input,readJournalFieldRole(root),true,strict):input;
}
export function journalFieldRolePlan(root=rootDir){
  const f=readJournalFieldRole(root);
  for(const [file,expected] of Object.entries(f.protected)){
    if(sha(fs.existsSync(path.join(root,'data/source_audits/pending-eight-integration-2026-12-27.json'))?projectPendingEightFile(file,fs.readFileSync(path.join(root,file)),file.endsWith('/insects.csv')?'baseline':'atlas-journal10-current-rebase',{root}):fs.readFileSync(path.join(root,file)))!==expected)throw Error('Unexpected field role protected file: '+file);
  }
  const plan=['normalized_data','public'].map(dir=>{
    const file=dir+'/hostplants.csv',before=fs.readFileSync(path.join(root,file));
    const historical=fs.existsSync(path.join(root,'data/source_audits/pending-eight-integration-2026-12-27.json'))?projectPendingEightFile(file,before,'atlas-journal10-current-rebase',{root}):before;
    const after=raw(historical,f,false,true);
    if(historical!==before){if(!Buffer.from(after).equals(Buffer.from(historical)))throw Error('Non-current later journal snapshot');return {file,before,after:before};}
    return {file,before,after};
  });
  if(!plan[0].before.equals(plan[1].before))throw Error('Mixed journal field role mirrors');
  return plan;
}
