import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { readScolytinae2Audit } from '../scripts/lib/scolytinae2History.mjs';
import { readToyamaiAudit } from '../scripts/lib/toyamaiHistory.mjs';
import { readMiccolamiaAudit } from '../scripts/lib/miccolamia22679History.mjs';
import { queueScolytinae2Redirects } from '../scripts/lib/scolytinae2Redirects.mjs';
import { queueToyamaiRedirects } from '../scripts/lib/toyamaiRedirects.mjs';
import { queueMiccolamiaRedirects } from '../scripts/lib/miccolamia22679Redirects.mjs';
import { createLegacyRedirectQueue, writeLegacyRedirects } from '../scripts/lib/meta/legacyRedirects.mjs';
import { ensureInsectProfileRouteShells } from '../scripts/lib/postbuild/insectProfileShells.mjs';
import { buildLegacyMetaCompatibilityShell } from '../scripts/lib/postbuild/legacyMetaShell.mjs';
import { assertRetiredAliasArtifacts } from '../scripts/lib/distSmoke/mergedIdRedirects.mjs';
import { buildInsectPath } from '../src/utils/insectSlug.js';

const sc=readScolytinae2Audit(),toyamai=readToyamaiAudit(),mic=readMiccolamiaAudit();
const owner=(row,type)=>({id:row.insect_id,name:row.japanese_name,routeName:row.japanese_name,type});
const profiles=new Map([
  ...sc.table.owners.map(o=>[o.id,owner(o.after,'barkbeetle')]),
  [toyamai.target.after.insect_id,owner(toyamai.target.after,'beetle')],
  [mic.tables.insects.ownerAfter.insect_id,owner(mic.tables.insects.ownerAfter,'longhornbeetle')],
]);
// Use only observed Miccolamia old paths recorded by the sealed audit.
const micOld=mic.liveCleanRoutes.filter(x=>decodeURI(x.url).includes(mic.redirect.legacyJapaneseName)).concat(
  mic.liveMetaRoutes.filter(x=>x.url.endsWith('/species-22679.html')||x.url.endsWith('/miccolamia-palurae-takakuwa-n-ohbayashi-1995.html')));
const micRoutes=micOld.map(x=>{
  const route=new URL(x.url).pathname,locale=route.startsWith('/en/')?'en':'ja';
  const target=buildInsectPath(profiles.get(mic.redirect.canonicalId),locale);
  return {route,locale,target,canonical:'https://orau98.github.io'+target,outputPath:route+(route.endsWith('/')?'index.html':'')};
});
const routes=[...sc.redirects.map(r=>({...r,noindex:true,query:false})),...toyamai.routes.map(r=>({...r,noindex:r.route.endsWith('.html'),query:r.route.endsWith('/')})),...micRoutes.map(r=>({...r,noindex:r.route.endsWith('.html'),query:false}))];
const fileFor=r=>decodeURIComponent(r.outputPath).slice(1);

test('all 18 sealed retirement aliases preserve source migration, clean byte identity and legacy meta navigation after postbuild',()=>{
  assert.equal(routes.length,18);assert.equal(new Set(routes.map(r=>r.route)).size,18);
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'atlas-retired-artifact-')),cwd=process.cwd();
  try{
    process.chdir(dir);fs.mkdirSync('public');fs.mkdirSync('dist');
    fs.writeFileSync('dist/index.html','<!doctype html><html><head><title>Test</title></head><body><div id="root"></div></body></html>');
    for(const locale of ['ja','en']){
      const q=createLegacyRedirectQueue(),args={locale,canonicalById:profiles,resolveTarget:i=>buildInsectPath(i,locale),legacyRedirects:q,publicDir:'public'};
      const scPaths=queueScolytinae2Redirects(args),toyPaths=queueToyamaiRedirects(args),micPaths=queueMiccolamiaRedirects(args);
      assert.equal(q.redirects.size,scPaths.size+toyPaths.size+micPaths.size);
      const pageOptions=route=>({noindex:scPaths.has(route)||((toyPaths.has(route)||micPaths.has(route))&&!route.endsWith('/index.html')),preserveQueryAndHash:toyPaths.has(route)&&route.endsWith('/index.html')});
      assert.equal(writeLegacyRedirects(q.redirects,{publicDir:'public',lang:locale,logPrefix:'fixture',pageOptions}),0);
    }
    for(const r of routes){const p=fileFor(r);fs.mkdirSync(path.dirname(path.join('dist',p)),{recursive:true});fs.copyFileSync(path.join('public',p),path.join('dist',p));}
    // Same production wrapper preserves the clean old paths byte-for-byte.
    ensureInsectProfileRouteShells(()=>{throw Error('retired alias must not render as an independent profile');});
    for(const r of routes){
      const p=fileFor(r),sourceHtml=fs.readFileSync(path.join('public',p),'utf8');
      if(r.route.endsWith('.html')){
        const cleanHtml='<!doctype html><html lang="'+r.locale+'"><head><meta name="robots" content="index, follow"><link rel="canonical" href="'+r.canonical+'"><title>Canonical</title></head><body><div id="root">profile</div></body></html>';
        fs.writeFileSync(path.join('dist',p),buildLegacyMetaCompatibilityShell({cleanHtml,sourceHtml,sourcePath:r.route,targetPath:r.target}));
      }
      const html=fs.readFileSync(path.join('dist',p),'utf8');
      const args={r,sourceHtml,html,noindex:r.noindex};assert.doesNotThrow(()=>assertRetiredAliasArtifacts(args));
      assert.throws(()=>assertRetiredAliasArtifacts({...args,sourceHtml:sourceHtml.replace('taxonomy-merge','other')}),/source migration marker/);
      assert.throws(()=>assertRetiredAliasArtifacts({...args,html:html.replace(r.canonical,'https://example.invalid/')}),/exact canonical/);
      assert.throws(()=>assertRetiredAliasArtifacts({...args,sitemap:r.route}),/obsolete URL in sitemap/);
      if(r.route.endsWith('.html')){
        assert.doesNotMatch(html,/x-redirect-kind/); // intentional legacy compatibility shell contract
        const script=html.match(/<script>([\s\S]*?__LEGACY_META_COMPATIBILITY__[\s\S]*?)<\/script>/)[1],seen=[];
        runInNewContext(script,{window:{location:{pathname:r.route,search:'?q=x',hash:'#tag'},history:{state:null,replaceState:(...x)=>seen.push(x[2])}}});
        assert.deepEqual(seen,[r.target+'?q=x#tag']);
        assert.throws(()=>assertRetiredAliasArtifacts({...args,html:sourceHtml}),/clean React route/);
      } else {
        assert.equal(html,sourceHtml);
      }
    }
  }finally{process.chdir(cwd);fs.rmSync(dir,{recursive:true,force:true});}
});
