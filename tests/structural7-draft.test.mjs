import {projectI4PriorRaw} from '../scripts/lib/i4History.mjs';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import Papa from 'papaparse';
import {projectN8PriorRaw} from '../scripts/lib/n8NextHistory.mjs';
import {projectH8PriorRaw} from '../scripts/lib/h8History.mjs';
import {readStructural7Audit,projectStructural7PriorRaw,projectStructural7PriorRows,assertStructural7CurrentOwners} from '../scripts/lib/structural7History.mjs';
import {queueStructural7Redirects} from '../scripts/lib/structural7Redirects.mjs';
import {createLegacyRedirectQueue,writeLegacyRedirects,buildLegacyRedirectHtml} from '../scripts/lib/meta/legacyRedirects.mjs';
import {buildLegacyMetaCompatibilityShell} from '../scripts/lib/postbuild/legacyMetaShell.mjs';
import {ensureInsectProfileRouteShells} from '../scripts/lib/postbuild/insectProfileShells.mjs';
import {hasNoindexRobotsMeta} from '../scripts/lib/metaPageLinks.mjs';
import {buildInsectPath} from '../src/utils/insectSlug.js';
import {buildExplorerSuggestions} from '../src/utils/explorerSuggestions.js';
import {verifyStructural7HreflangOwners} from '../scripts/lib/structural7Hreflang.mjs';
import {getAlternateLinks,getLinkHref,getMetaContent} from '../scripts/lib/htmlHead.mjs';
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
 assert.equal(sha(projectI4PriorRaw(raw,'insects',{strict:true})),f.table.after_sha256);
 assert.deepEqual(raw,read('public/insects.csv'));
 assertStructural7CurrentOwners(rows);
 const old=projectStructural7PriorRaw(raw,'insects',{strict:true});
 assert.equal(sha(old),f.table.before_sha256);
 assert.deepEqual(projectStructural7PriorRows(rows,'insects',{strict:true}),Papa.parse(old.toString(),{header:true,skipEmptyLines:true}).data);
 assert.throws(()=>projectStructural7PriorRaw(Buffer.concat([raw,Buffer.from('\n')]),'insects',{strict:true}));
 assert.throws(()=>projectStructural7PriorRows(rows.map((r,i)=>i? r:{...r,notes:'tampered'}),'insects',{strict:true}));
 for(const [table,hash] of Object.entries(f.unchanged_tables))assert.equal(sha(projectH8PriorRaw(projectN8PriorRaw(read('normalized_data/'+table+'.csv'),table,{strict:true}),table,{strict:true})),hash);
});
test('exact 23 observed same-language route outputs: clean crawlable, meta noindex, 46 absent variants unchanged',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'atlas-structural7-test-'));
 try{
  let count=0;
  for(const locale of ['ja','en']){
   const q=createLegacyRedirectQueue();
   const paths=queueStructural7Redirects({locale,canonicalById:owners,resolveTarget:i=>buildInsectPath(i,locale),legacyRedirects:q,publicDir:dir});
   assert.equal(q.redirects.size,paths.size);
   assert.equal(writeLegacyRedirects(q.redirects,{publicDir:dir,lang:locale,logPrefix:'test',pageOptions:p=>({noindex:paths.has(p)&&!p.endsWith('/index.html'),preserveQueryAndHash:paths.has(p)&&p.endsWith('/index.html')})}),0);
   for(const r of f.redirects.filter(x=>x.locale===locale)){
    const html=fs.readFileSync(path.join(dir,...r.outputPath.slice(1).split('/').map(decodeURIComponent)),'utf8');
    assert.equal(hasNoindexRobotsMeta(html),r.route.endsWith('.html'),r.route);
    assert.match(html,/name="x-redirect-kind" content="taxonomy-merge"/);
    assert.ok(html.includes('href="'+r.canonical+'"'),r.route);
    assert.ok(html.includes('content="0;url='+r.canonical+'"'),r.route);
    assert.ok(html.includes('<html lang="'+locale+'">'),r.route);
    const isClean=!r.route.endsWith('.html');
    if(isClean){
     assert.match(html,/<noscript><meta http-equiv="refresh"[^>]+><\/noscript>/);
     assert.equal((html.match(/<meta http-equiv="refresh"/g)||[]).length,1);
     const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
     for(const [search,hash] of [['',''],['?verify=abc&next=https%3A%2F%2Fevil.example%2F','#!%E3%83%86%E3%82%B9%E3%83%88'],['?value=%3Cscript%3E%26x&value=2','#a%20b']]){
      const destinations=[];
      runInNewContext(script,{URL,window:{location:{origin:'https://orau98.github.io',search,hash,replace:u=>destinations.push(u)}}});
      assert.deepEqual(destinations,[new URL(r.target,'https://orau98.github.io').href+search+hash],r.route);
     }
    }else{
     assert.ok(!html.includes('<noscript><meta http-equiv'),r.route);
     assert.ok(html.includes('window.location.replace('+JSON.stringify(r.canonical)+')'),r.route);
    }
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
   const source=buildLegacyRedirectHtml({lang:r.locale,title:r.oldId,targetUrl:r.canonical,noindex:r.route.endsWith('.html'),redirectKind:'taxonomy-merge',preserveQueryAndHash:!r.route.endsWith('.html')});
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

test('query/hash preservation is opt-in only and rejects unsafe targets',()=>{
 const args={lang:'ja',title:'unrelated',targetUrl:'https://orau98.github.io/moth/known/',noindex:false,redirectKind:'taxonomy-merge'};
 const generic=buildLegacyRedirectHtml(args);
 assert.equal(generic,buildLegacyRedirectHtml({...args,preserveQueryAndHash:false}));
 assert.match(generic,/<meta http-equiv="refresh" content="0;url=https:\/\/orau98\.github\.io\/moth\/known\/">/);
 assert.ok(generic.includes('window.location.replace("https://orau98.github.io/moth/known/")'));
 assert.doesNotMatch(generic,/<noscript><meta http-equiv/);
 for(const targetUrl of ['https://evil.example/moth/known/','https://orau98.github.io/en/moth/known/','https://orau98.github.io/moth/a%2Fb/','https://orau98.github.io/moth/known/?x=1','https://orau98.github.io/moth/known/#x']){
  assert.throws(()=>buildLegacyRedirectHtml({...args,targetUrl,preserveQueryAndHash:true}),/Unsafe structural redirect target/);
 }
 for(const wrong of [{redirectKind:''},{noindex:true},{lang:'fr'}])assert.throws(()=>buildLegacyRedirectHtml({...args,...wrong,preserveQueryAndHash:true}),/Unsafe structural redirect target/);
});

test('two exact obsolete EN compatibility shells cannot poison the indexable canonical hreflang owner',()=>{
 const cleanPages=new Map(),recordsByPath=new Map(),pageStates=new Map(),indexableRecords=new Map();
 const metadata=(relativePath,html)=>({relativePath,canonical:getLinkHref(html,'canonical'),robots:getMetaContent(html,'name','robots'),alternates:getAlternateLinks(html)});
 for(const oldId of ['species-2093','species-2034']){
  const p=f.pairs.find(p=>p.old.before.row.insect_id===oldId);
  const ja=p.canonicalMetaRoutes.find(x=>x[1]==='ja'),en=p.canonicalMetaRoutes.find(x=>x[1]==='en');
  const old=f.redirects.find(x=>x.oldId===oldId&&x.locale==='en'&&x.route.endsWith('.html'));
  assert.notEqual(old.route,en[2]);assert.equal(old.robots,'noindex, follow');
  for(const row of [ja,en]){
   const lang=row[1],canonical=row[4],target=new URL(canonical).pathname;
   const html='<html lang="'+lang+'"><head><meta name="robots" content="index, follow"><link rel="canonical" href="'+canonical+'"><link rel="alternate" hreflang="ja" href="'+ja[4]+'"><link rel="alternate" hreflang="en" href="'+en[4]+'"></head><body><div id="root">Current named counterpart</div></body></html>';
   cleanPages.set(canonical,html);
   const legacy=buildLegacyMetaCompatibilityShell({cleanHtml:html,sourceHtml:html,sourcePath:row[2],targetPath:target});
   const rec=metadata('dist'+row[2],legacy);recordsByPath.set(rec.relativePath,rec);pageStates.set(rec.canonical,rec);indexableRecords.set(rec.canonical,rec);
  }
  const oldHtml=buildLegacyMetaCompatibilityShell({cleanHtml:cleanPages.get(en[4]),sourceHtml:buildLegacyRedirectHtml({lang:'en',targetUrl:old.canonical,noindex:true,redirectKind:'taxonomy-merge'}),sourcePath:old.route,targetPath:old.target});
  const obsolete=metadata('dist'+old.route,oldHtml);
  assert.match(obsolete.robots,/noindex/);assert.equal(obsolete.canonical,en[4]);recordsByPath.set(obsolete.relativePath,obsolete);pageStates.set(obsolete.canonical,obsolete);
 }
 const args={recordsByPath,pageStates,indexableRecords,readCleanHref:href=>cleanPages.get(href)};
 const replacements=verifyStructural7HreflangOwners(args);assert.equal(replacements.length,2);
 for(const [canonical,record] of replacements){assert.equal(indexableRecords.get(canonical),record);assert.notEqual(pageStates.get(canonical),record);assert.doesNotMatch(record.robots,/noindex/);}
 const [canonical,owner]=replacements[0],obsolete=pageStates.get(canonical),realClean=cleanPages.get(canonical);
 // Same semantics if indexable EN meta happened to be scanned after the alias.
 assert.equal(verifyStructural7HreflangOwners({...args,pageStates:new Map([...pageStates,[canonical,owner]])}).length,2);
 assert.throws(()=>verifyStructural7HreflangOwners({...args,readCleanHref:href=>href===canonical?realClean.replace('index, follow','noindex, follow'):cleanPages.get(href)}),/actual clean target not indexable/);
 assert.throws(()=>verifyStructural7HreflangOwners({...args,readCleanHref:href=>href===canonical?'':cleanPages.get(href)}),/missing actual clean target/);
 assert.throws(()=>verifyStructural7HreflangOwners({...args,recordsByPath:new Map([...recordsByPath,[obsolete.relativePath,{...obsolete,robots:'index, follow'}]])}),/indexability mismatch/);
 assert.throws(()=>verifyStructural7HreflangOwners({...args,recordsByPath:new Map([...recordsByPath,[owner.relativePath,{...owner,alternates:[]}]])}),/reciprocal\/self hreflang mismatch/);
 const missing=new Map(recordsByPath);missing.delete(owner.relativePath);
 assert.throws(()=>verifyStructural7HreflangOwners({...args,recordsByPath:missing}),/missing exact metadata file/);
 assert.throws(()=>verifyStructural7HreflangOwners({...args,pageStates:new Map([...pageStates,[canonical,{...obsolete,relativePath:'dist/en/meta/moth/unreviewed.html'}]])}),/unexpected canonical state owner/);
});
