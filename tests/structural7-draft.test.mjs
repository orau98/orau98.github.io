import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import Papa from 'papaparse';
import {readStructural7Audit,projectStructural7PriorRaw,projectStructural7PriorRows,assertStructural7CurrentOwners} from '../scripts/lib/structural7History.mjs';
import {queueStructural7Redirects} from '../scripts/lib/structural7Redirects.mjs';
import {createLegacyRedirectQueue,writeLegacyRedirects,buildLegacyRedirectHtml} from '../scripts/lib/meta/legacyRedirects.mjs';
import {buildLegacyMetaCompatibilityShell} from '../scripts/lib/postbuild/legacyMetaShell.mjs';
import {ensureInsectProfileRouteShells} from '../scripts/lib/postbuild/insectProfileShells.mjs';
import {hasNoindexRobotsMeta} from '../scripts/lib/metaPageLinks.mjs';
import {buildInsectPath} from '../src/utils/insectSlug.js';
import {buildExplorerSuggestions} from '../src/utils/explorerSuggestions.js';
import {getHistoricalInsectSearchTerms,getExactHistoricalInsectSearchOwner} from '../src/utils/historicalInsectSearchTerms.js';
import {filterBySearchQuery,parseSearchQuery} from '../src/utils/searchQuery.js';
const f=readStructural7Audit(),sha=x=>createHash('sha256').update(x).digest('hex');
const read=x=>fs.readFileSync(new URL('../'+x,import.meta.url));
const raw=read('normalized_data/insects.csv'),rows=Papa.parse(raw.toString(),{header:true,skipEmptyLines:true}).data;
const owners=new Map(f.pairs.map(p=>{
 const r=p.canonical.before.row;
 return [r.insect_id,{id:r.insect_id,name:r.japanese_name,scientificName:r.scientific_name,alternativeNames:r.alternative_name,classification:{genus:r.genus},type:r.family==='Chrysomelidae'?'leafbeetle':'moth'}];
}));
test('exact seven retired rows reversible and raw mirrors/other data unchanged',()=>{
 assert.equal(sha(raw),f.table.after_sha256);
 assert.deepEqual(raw,read('public/insects.csv'));
 assertStructural7CurrentOwners(rows);
 const old=projectStructural7PriorRaw(raw,'insects',{strict:true});
 assert.equal(sha(old),f.table.before_sha256);
 assert.deepEqual(projectStructural7PriorRows(rows,'insects',{strict:true}),Papa.parse(old.toString(),{header:true,skipEmptyLines:true}).data);
 assert.throws(()=>projectStructural7PriorRaw(Buffer.concat([raw,Buffer.from('\n')]),'insects',{strict:true}));
 assert.throws(()=>projectStructural7PriorRows(rows.map((r,i)=>i? r:{...r,notes:'tampered'}),'insects',{strict:true}));
 for(const [table,hash] of Object.entries(f.unchanged_tables))assert.equal(sha(read('normalized_data/'+table+'.csv')),hash);
});
test('exact 23 observed route outputs are same-language noindex; all 46 known absent clean variants stay absent',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'atlas-structural7-test-'));
 try{
  let count=0;
  for(const locale of ['ja','en']){
   const q=createLegacyRedirectQueue();
   const paths=queueStructural7Redirects({locale,canonicalById:owners,resolveTarget:i=>buildInsectPath(i,locale),legacyRedirects:q,publicDir:dir});
   assert.equal(q.redirects.size,paths.size);
   assert.equal(writeLegacyRedirects(q.redirects,{publicDir:dir,lang:locale,logPrefix:'test',pageOptions:p=>({noindex:paths.has(p)})}),0);
   for(const r of f.redirects.filter(x=>x.locale===locale)){
    const html=fs.readFileSync(path.join(dir,...r.outputPath.slice(1).split('/').map(decodeURIComponent)),'utf8');
    assert.match(html,/name="robots" content="noindex, follow"/);
    assert.match(html,/name="x-redirect-kind" content="taxonomy-merge"/);
    assert.ok(html.includes('href="'+r.canonical+'"'),r.route);
    assert.ok(html.includes('content="0;url='+r.canonical+'"'),r.route);
    assert.ok(html.includes('<html lang="'+locale+'">'),r.route);
    count++;
   }
  }
  assert.equal(count,23);
  for(const r of f.pairs.flatMap(p=>p.probe404)){
   assert.equal(fs.existsSync(path.join(dir,...r.slice(1).split('/').filter(Boolean).map(decodeURIComponent),'index.html')),false,r);
  }
  const q=createLegacyRedirectQueue();
  assert.throws(()=>queueStructural7Redirects({locale:'ja',canonicalById:owners,resolveTarget:i=>buildInsectPath(i,'ja'),legacyRedirects:q,publicDir:dir}),/Conflicting structural7/);
  assert.throws(()=>queueStructural7Redirects({locale:'ja',canonicalById:new Map(),resolveTarget:i=>buildInsectPath(i,'ja'),legacyRedirects:q,publicDir:dir}),/Unexpected structural7 route owner/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('14 exact approved source terms map only to the correct canonical owner for JA and EN',()=>{
 const allInsects=[...owners.values()];
 for(const x of f.aliasMatrix){
  assert.equal(getExactHistoricalInsectSearchOwner(x.term),x.target);
  const query=parseSearchQuery(x.term);
  const result=filterBySearchQuery(allInsects.filter(i=>i.id===getExactHistoricalInsectSearchOwner(query.text)),query,i=>[i.name,i.scientificName,...Object.values(getHistoricalInsectSearchTerms(i.id)).flat()].map(x=>x.toLowerCase()));
  assert.deepEqual(result.map(i=>i.id),[x.target],x.term);
  for(const locale of ['ja','en']){
   const s=buildExplorerSuggestions({searchTerm:x.term,activeTab:'insects',locale,allInsects,insectImageIndex:{imageNames:new Set(),imageExtensions:new Map(),normalizedEntries:new Map()}});
   assert.deepEqual(s.filter(x=>x.detailPath).map(x=>x.detailPath),[buildInsectPath(owners.get(x.target),locale)],x.term);
  }
 }
 assert.equal(getExactHistoricalInsectSearchOwner('not an approved alias'),'');
 for(const p of f.pairs)assert.deepEqual(getHistoricalInsectSearchTerms(p.old.before.row.insect_id),{japanese:[],scientific:[]});
});

test('postbuild keeps clean redirects byte-exact and legacy meta compatibility shells noindex with same-language target',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'atlas-structural7-postbuild-'));
 const cwd=process.cwd();
 try{
  process.chdir(dir);
  fs.mkdirSync('dist',{recursive:true});
  fs.writeFileSync('dist/index.html','<!DOCTYPE html><html><head><title>Test</title></head><body><div id="root"></div></body></html>');
  const clean=[];
  for(const r of f.redirects){
   const source=buildLegacyRedirectHtml({lang:r.locale,title:r.oldId,targetUrl:r.canonical,noindex:true,redirectKind:'taxonomy-merge'});
   if(r.route.endsWith('.html')){
    const target='<!DOCTYPE html><html lang="'+r.locale+'"><head><meta name="robots" content="index, follow"><link rel="canonical" href="'+r.canonical+'"><title>Canonical</title></head><body><div id="root">content</div></body></html>';
    const compat=buildLegacyMetaCompatibilityShell({cleanHtml:target,sourceHtml:source,sourcePath:r.route,targetPath:r.target});
    assert.ok(hasNoindexRobotsMeta(compat),r.route);
    assert.ok(compat.includes('href="'+r.canonical+'"'),r.route);
    assert.ok(compat.includes('window.__LEGACY_META_TARGET_PATH__ = '+JSON.stringify(r.target)),r.route);
    assert.ok(compat.includes('window.history.replaceState'),r.route);
   }else{
    const file=path.join('dist',...r.outputPath.slice(1).split('/').map(decodeURIComponent));
    fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,source);
    clean.push([file,source]);
   }
  }
  ensureInsectProfileRouteShells(()=>{throw Error('A taxonomy redirect must not be rendered as a profile');});
  for(const [file,source] of clean)assert.equal(fs.readFileSync(file,'utf8'),source,file);
  assert.equal(clean.length,14);
 }finally{process.chdir(cwd);fs.rmSync(dir,{recursive:true,force:true});}
});
