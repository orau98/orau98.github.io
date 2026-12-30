import {projectCryptocephalusScopeTechnical} from './cryptocephalusScopeHistory.mjs';
import { beforeButterflyLarvaeRaw, beforeButterflyLarvaeRows, projectH324H056Raw, projectH324H056Rows } from './shirozuHara.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const FILE='data/source_audits/three-source-role-corrections-2026-12-29.json';
const SEAL='28ca995324079d4b8e3e53400980a1a269929a994fc3cf710f5c9c412c88855e';
const sha=x=>createHash('sha256').update(x).digest('hex');
const rowDigest=rows=>sha(JSON.stringify(rows.map(r=>Object.fromEntries(Object.keys(r).sort().map(k=>[k,r[k]])))));
const check=(ok,msg)=>{if(!ok)throw Error('Three source role exact history: '+msg);};
export function readThreeSourceRole(root=ROOT){
 const b=fs.readFileSync(path.join(root,FILE));check(sha(b)===SEAL,'sealed fixture');
 const f=JSON.parse(b);
 check(f.pin==='becd939abc5f1fb6b9f053726779939f50097205'&&f.rowCount===22128&&f.changes.length===3&&new Set(f.changes.map(c=>c.id)).size===3,'scope');
 return f;
}
// Historical view only. Unknown input remains unchanged for existing predecessor guards.
export function projectThreeSourceRoleRaw(file,input,{root=ROOT,strict=false}={}){
 input=projectCryptocephalusScopeTechnical(file,input);
 input = beforeButterflyLarvaeRaw(file, projectH324H056Raw(file,input));
 if(file!=='normalized_data/hostplants.csv'&&file!=='public/hostplants.csv')return input;
 const f=readThreeSourceRole(root),h=sha(input);
 if(h===f.beforeSHA)return input;
 if(h!==f.afterSHA){if(strict)throw Error('Unexpected exact three source role successor');return input;}
 const l=input.toString('utf8').match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 check(l.length===f.rowCount+1,'physical count');
 for(const c of f.changes){check(l[c.index]===c.rawAfterLine,'exact line '+c.id);l[c.index]=c.rawBeforeLine;}
 const out=l.join('');check(sha(out)===f.beforeSHA,'complete predecessor bytes');
 return Buffer.isBuffer(input)?Buffer.from(out):out;
}
export function projectThreeSourceRoleRows(input,table,{root=ROOT,strict=false}={}){
 input = beforeButterflyLarvaeRows(projectH324H056Rows(input,table), table);
 if(table!=='hostplants')return input;
 const f=readThreeSourceRole(root);
 // Older snapshots are passed unchanged to the earlier sealed guards. Only the
 // exact current postimage can trigger the inverse; never skip strict hashing.
 if(!strict&&(input.length!==f.rowCount||!f.changes.every(c=>isDeepStrictEqual(input[c.index-1],c.after))))return input;
 const h=rowDigest(input);
 if(input.length===f.rowCount&&h===f.beforeRowsSHA)return input;
 if(input.length!==f.rowCount||h!==f.afterRowsSHA){if(strict)throw Error('Unexpected exact three source role rows');return input;}
 const out=[...input];for(const c of f.changes){check(isDeepStrictEqual(out[c.index-1],c.after),'exact row '+c.id);out[c.index-1]=c.before;}
 check(rowDigest(out)===f.beforeRowsSHA,'complete predecessor rows');return out;
}
