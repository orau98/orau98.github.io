import fs from 'node:fs';
import path from 'node:path';
import {readScolytinae2Audit} from './scolytinae2History.mjs';
const expected = new Map([['species-SC278','カシワザイノキクイムシ'],['species-SC279','フタイロキクイムシ']]);
// Only the eight observed obsolete pages; do not create any additional static aliases.
export function queueScolytinae2Redirects({locale,canonicalById,resolveTarget,legacyRedirects,publicDir}){
  if(!['ja','en'].includes(locale))throw Error('Invalid Scolytinae 2 locale');
  const paths=new Set(), f=readScolytinae2Audit();
  for(const r of f.redirects.filter(r=>r.locale===locale)){
    if(canonicalById.has(r.oldId)||!canonicalById.has(r.targetId))throw Error('Unexpected Scolytinae 2 owners');
    const target=resolveTarget(canonicalById.get(r.targetId));
    const fixed=(locale==='en'?'/en':'')+'/barkbeetle/'+encodeURIComponent(expected.get(r.targetId))+'/';
    if(!expected.has(r.targetId)||target!==fixed||r.target!==fixed||r.canonical!=='https://orau98.github.io'+fixed)throw Error('Unsafe Scolytinae 2 canonical');
    const parts=r.outputPath.slice(1).split('/').map(decodeURIComponent);
    if(parts.some(p=>!p||p==='.'||p==='..'||/[/\\\0]/.test(p)))throw Error('Unsafe Scolytinae 2 output');
    if(fs.existsSync(path.join(publicDir,...parts))||legacyRedirects.redirects.has(r.outputPath))throw Error('Conflicting Scolytinae 2 legacy path '+r.outputPath);
    legacyRedirects.add(r.outputPath,r.canonical,r.oldId,'taxonomy-merge');
    paths.add(r.outputPath);
  }
  if(paths.size!==4)throw Error('Unexpected Scolytinae 2 route count');
  return paths;
}
