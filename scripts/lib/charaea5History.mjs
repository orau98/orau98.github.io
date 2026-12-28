import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';

const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const FILE='data/source_audits/charaea-five-genus-combinations-2026-12-27.json';
const sha=x=>createHash('sha256').update(x).digest('hex');
const sort=r=>Object.fromEntries(Object.keys(r).sort().map(k=>[k,r[k]]));
const rowSha=r=>sha(JSON.stringify(sort(r)));
const rowsSha=rows=>sha(JSON.stringify(rows.map(sort)));
const req=(ok,msg)=>{if(!ok)throw Error('Charaea 5 history: '+msg);};
const ids=['species-H343','species-H345','species-H346','species-H347','species-H349'];
export function readCharaea5Audit(root=ROOT){
  const bytes=fs.readFileSync(path.join(root,FILE));
  req(sha(bytes)==='e4636c7beafa638755234659cec8f94f81f2e6198e128040d5b603e24a4f0489','sealed fixture');
  const f=JSON.parse(bytes);
  req(isDeepStrictEqual(f.rows.map(r=>r.id),ids)&&f.row_count===10073,'exact five IDs');
  for(const r of f.rows){
    req(r.before.insect_id===r.id&&r.after.insect_id===r.id,'stable owner');
    req(rowSha(r.before)===r.before_sha256&&rowSha(r.after)===r.after_sha256,'exact before/after row');
    req(isDeepStrictEqual(Object.keys(r.before).filter(k=>r.before[k]!==r.after[k]).sort(),['genus','scientific_name','synonyms']),'exact three fields');
    req(r.after.synonyms===r.before.scientific_name&&r.after.scientific_name===r.before.scientific_name.replace(/^Taphinellina /,'Charaea '),'former combination');
    req(sha(r.before_line)===r.before_line_sha256&&sha(r.after_line)===r.after_line_sha256,'exact raw lines');
  }
  req(f.rows.reduce((n,r)=>n+r.H.length,0)===11&&f.rows.reduce((n,r)=>n+r.N.length,0)===5,'owner dependencies');
  req(Object.keys(f.technical).sort().join('|')==='scripts/lib/previousInsectMetaSlugs.json|src/utils/insectScientificName.js','two technical insertions');
  for(const s of Object.values(f.technical))req(sha(s.inserted_text)===s.inserted_sha256,'technical insertion hash');
  return f;
}
export function projectCharaea5PriorRaw(input,table,{root=ROOT,strict=false}={}){
  if(table!=='insects')return input;
  const h=sha(input);
  if(h==='45e3494e53a6227e416b0d63e1c3bb19e3f8b4ca1606bc4d0a47cc0539941f3f')return input;
  if(h!=='43e705fa0cf43a59bdcb211774992e0aaa550023e101e61f66d40dbca5eeb9f5'){
    if(strict)throw Error('Unexpected Charaea 5 raw successor');return input;
  }
  const f=readCharaea5Audit(root),lines=input.toString('utf8').match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
  req(lines.length===f.row_count+1&&lines.every(l=>l.endsWith('\r\n')),'exact line structure');
  for(const r of f.rows){req(lines[r.line_index]===r.after_line,'exact after line');lines[r.line_index]=r.before_line;}
  const prior=lines.join('');req(sha(prior)===f.before_file_sha256,'exact earlier bytes');
  return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
export function projectCharaea5PriorRows(input,table,{root=ROOT,strict=false}={}){
  if(table!=='insects')return input;
  if(input.length!==10073||!fs.existsSync(path.join(root,FILE))){if(strict)throw Error('Unexpected Charaea 5 row predecessor');return input;}
  const f=readCharaea5Audit(root),h=rowsSha(input);
  if(h===f.before_rows_sha256)return input;
  if(h!==f.after_rows_sha256){if(strict)throw Error('Unexpected Charaea 5 row successor');return input;}
  const prior=[...input];
  for(const r of f.rows){req(isDeepStrictEqual(prior[r.line_index-1],r.after),'exact after owner');prior[r.line_index-1]=r.before;}
  req(rowsSha(prior)===f.before_rows_sha256,'exact earlier rows');
  return prior;
}
export function projectCharaea5PriorTechnical(file,input,{root=ROOT,strict=false}={}){
  if(!['scripts/lib/previousInsectMetaSlugs.json','src/utils/insectScientificName.js'].includes(file))return input;
  if(!fs.existsSync(path.join(root,FILE))){if(strict)throw Error('Missing Charaea 5 fixture');return input;}
  const s=readCharaea5Audit(root).technical[file],h=sha(input);
  if(h===s.before_sha256)return input;
  if(h!==s.after_sha256){if(strict)throw Error('Unexpected Charaea 5 technical successor '+file);return input;}
  const bytes=Buffer.from(input),ins=Buffer.from(s.inserted_text);
  req(bytes.subarray(s.offset,s.offset+ins.length).equals(ins),'exact inserted bytes');
  const prior=Buffer.concat([bytes.subarray(0,s.offset),bytes.subarray(s.offset+ins.length)]);
  req(sha(prior)===s.before_sha256,'exact earlier technical bytes');
  return Buffer.isBuffer(input)?prior:prior.toString('utf8');
}
