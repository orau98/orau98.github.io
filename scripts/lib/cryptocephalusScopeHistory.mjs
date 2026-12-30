import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
const moduleDir=path.dirname(fileURLToPath(import.meta.url));
// release-validation bundles this module into scripts/validate-normalized.mjs.
const root=path.resolve(moduleDir,path.basename(moduleDir)==='lib'?'../..':'..');
const fixture='data/source_audits/cryptocephalus-species-scope-2026-12-30.json';
const seal='94b1cc624df59df018fa9f2bcf7363307260f7c8ae90811cf2a8bec65a367673';
const sha=x=>createHash('sha256').update(x).digest('hex');
const canon=r=>Object.fromEntries(Object.keys(r).sort().map(k=>[k,r[k]]));
const digest=rows=>sha(JSON.stringify(rows.map(canon)));
const tableName=f=>/^(?:normalized_data|public)\/(insects|hostplants|general_notes)\.csv$/.exec(f)?.[1];
export function readCryptocephalusScope(directory=root){
 const raw=fs.readFileSync(path.join(directory,fixture));assert.equal(sha(raw),seal);
 const f=JSON.parse(raw);
 assert.equal(f.baseTree,'9ff6d0bc3a7b754525d96facef327102c56386df');
 for(const [table,t] of Object.entries(f.tables)){
  assert.equal(t.beforeCount-t.afterCount,t.changes.filter(c=>!c.afterRow).length);
  for(const c of t.changes){
   assert.equal(sha(c.beforeLine),c.beforeLineSHA);
   assert.equal(sha(JSON.stringify(canon(c.beforeRow))),c.oldKey[2]);
   if(c.afterRow){
    assert.equal(sha(c.afterLine),c.afterLineSHA);
    assert.equal(sha(JSON.stringify(canon(c.afterRow))),c.newKey[2]);
   }
   assert.equal(c.oldKey[0],table);
  }
 }
 return f;
}
let cached;const get=()=>cached??=readCryptocephalusScope();
export function projectCryptocephalusScopeRaw(file,input,{strict=false}={}){
 const table=tableName(file);if(!table)return input;
 const t=get().tables[table],hash=sha(input);if(hash===t.beforeSHA)return input;
 if(hash!==t.afterSHA){if(strict)throw Error('Unexpected Cryptocephalus exact successor bytes: '+file);return input;}
 const lines=input.toString('utf8').match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 assert.equal(lines.length,t.afterCount+1);
 for(const c of t.changes){
  if(!c.afterLine){lines.splice(c.physicalIndex0,0,c.beforeLine);continue;}
  assert.equal(lines[c.physicalIndex0],c.afterLine,c.id);lines[c.physicalIndex0]=c.beforeLine;
 }
 const out=lines.join('');assert.equal(sha(out),t.beforeSHA);
 return Buffer.isBuffer(input)?Buffer.from(out):out;
}
export function projectCryptocephalusScopeRows(input,table,{strict=false}={}){
 const t=get().tables[table];if(!t)return input;
 if(!strict&&input.length!==t.afterCount)return input;
 const hash=digest(input);if(hash===t.beforeRowsSHA)return input;
 if(hash!==t.afterRowsSHA){if(strict)throw Error('Unexpected Cryptocephalus exact successor rows: '+table);return input;}
 const prior=[...input];
 for(const c of t.changes){
  if(!c.afterRow){prior.splice(c.physicalIndex0-1,0,c.beforeRow);continue;}
  assert.ok(isDeepStrictEqual(prior[c.physicalIndex0-1],c.afterRow),c.id);
  prior[c.physicalIndex0-1]=c.beforeRow;
 }
 assert.equal(digest(prior),t.beforeRowsSHA);return prior;
}
export function verifyCryptocephalusScopeState(read){
 const route=get().routeHistory,routeBytes=read(route.file);
 assert.equal(sha(routeBytes),route.afterSHA);
 assert.equal(sha(projectCryptocephalusScopeTechnical(route.file,routeBytes,{strict:true})),route.beforeSHA);
 for(const [table,t] of Object.entries(get().tables)){
  const f='normalized_data/'+table+'.csv',raw=read(f),mirror=read('public/'+table+'.csv');
  assert.ok(Buffer.isBuffer(raw)&&Buffer.isBuffer(mirror)&&raw.equals(mirror),'Cryptocephalus mirror mismatch: '+table);
  assert.equal(sha(raw),t.afterSHA);
  assert.equal(sha(projectCryptocephalusScopeRaw(f,raw,{strict:true})),t.beforeSHA);
 }
}

export function projectCryptocephalusScopeTechnical(file,input,{strict=false}={}){
 const f=get().routeHistory;if(file!==f.file)return input;
 const h=sha(input);if(h===f.beforeSHA)return input;
 if(h!==f.afterSHA){if(strict)throw Error('Unexpected Cryptocephalus exact route-history bytes');return input;}
 const bytes=Buffer.from(input),inserted=Buffer.from(f.insertedText);
 assert.equal(sha(inserted),f.insertedSHA);
 assert.ok(bytes.subarray(f.offset,f.offset+inserted.length).equals(inserted));
 const prior=Buffer.concat([bytes.subarray(0,f.offset),bytes.subarray(f.offset+inserted.length)]);
 assert.equal(sha(prior),f.beforeSHA);return Buffer.isBuffer(input)?prior:prior.toString('utf8');
}
