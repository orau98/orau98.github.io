import fs from 'node:fs';
import path from 'node:path';
import {readToyamaiAudit} from './toyamaiHistory.mjs';

// Preserve only the six actually observed published routes. 404 probes stay absent.
export function queueToyamaiRedirects({locale,canonicalById,resolveTarget,legacyRedirects,publicDir}){
 const f=readToyamaiAudit(), paths=new Set();
 if(canonicalById.has('species-21798')||!canonicalById.has('species-10084'))throw Error('Unexpected Toyamai route owners');
 for(const r of f.routes.filter(x=>x.locale===locale)){
  if(decodeURI(resolveTarget(canonicalById.get('species-10084')))!==decodeURI(r.target))throw Error('Unexpected Toyamai canonical route');
  const output=path.join(publicDir,...r.outputPath.slice(1).split('/').map(decodeURIComponent));
  if(fs.existsSync(output)||legacyRedirects.redirects.has(r.outputPath))throw Error('Conflicting Toyamai legacy route '+r.outputPath);
  legacyRedirects.add(r.outputPath,r.canonical,'Agrilus toyamai','taxonomy-merge');
  paths.add(r.outputPath);
 }
 return paths;
}
