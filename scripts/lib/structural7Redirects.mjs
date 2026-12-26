import {readStructural7Audit} from './structural7History.mjs';
import fs from 'node:fs';
import path from 'node:path';

// Exact observed historical URL allowlist only. Do not synthesize ID/scientific variants.
export function queueStructural7Redirects({locale,canonicalById,resolveTarget,legacyRedirects,publicDir}){
 const f=readStructural7Audit(), noindex=new Set();
 for(const e of f.redirects.filter(x=>x.locale===locale)){
  if(canonicalById.has(e.oldId)||!canonicalById.has(e.targetId))throw Error('Unexpected structural7 route owner '+e.oldId);
  const target=resolveTarget(canonicalById.get(e.targetId));
  if(decodeURI(target)!==decodeURI(e.target))throw Error('Unexpected structural7 canonical route '+e.targetId);
  const output=path.join(publicDir,...e.outputPath.replace(/^\//,'').split('/').map(decodeURIComponent));
  if(fs.existsSync(output)||legacyRedirects.redirects.has(e.outputPath))throw Error('Conflicting structural7 legacy route '+e.outputPath);
  legacyRedirects.add(e.outputPath,e.canonical, e.oldId,'taxonomy-merge');
  noindex.add(e.outputPath);
 }
 return noindex;
}
