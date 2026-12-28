import {readPendingEightSolo} from '../scripts/lib/pendingEightHistory.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import Papa from 'papaparse';
import {readToyamaiAudit,projectToyamaiPriorRaw,projectToyamaiPriorRows} from '../scripts/lib/toyamaiHistory.mjs';
import {queueToyamaiRedirects} from '../scripts/lib/toyamaiRedirects.mjs';
import {verifyToyamaiHreflangOwners} from '../scripts/lib/toyamaiHreflang.mjs';
import {buildLegacyMetaCompatibilityShell} from '../scripts/lib/postbuild/legacyMetaShell.mjs';
import {hasNoindexRobotsMeta} from '../scripts/lib/metaPageLinks.mjs';
import {ensureInsectProfileRouteShells} from '../scripts/lib/postbuild/insectProfileShells.mjs';
import {createLegacyRedirectQueue,writeLegacyRedirects,buildLegacyRedirectHtml} from '../scripts/lib/meta/legacyRedirects.mjs';
import {buildInsectPath,findInsectByRouteName} from '../src/utils/insectSlug.js';
import {buildExplorerSuggestions} from '../src/utils/explorerSuggestions.js';
const read=file=>readPendingEightSolo(file,fs.readFileSync(new URL('../'+file,import.meta.url)),'atlas-toyamai-future-draft'),sha=x=>createHash('sha256').update(x).digest('hex');
const parse=raw=>Papa.parse(raw.toString('utf8'),{header:true,skipEmptyLines:true}).data;
const f=readToyamaiAudit();
const target={id:'species-10084',type:'beetle',name:f.target.after.japanese_name,scientificName:f.target.after.scientific_name,synonyms:f.target.after.synonyms,classification:{genus:'Agrilus',family:'Buprestidae'}};
test('one exact synonym and retirement; mirrored bytes, exact inverse and retained dependent rows',()=>{
 const raw=read('normalized_data/insects.csv'), rows=parse(raw);
 assert.equal(sha(raw),f.raw_table.proposed_sha256);
 assert.deepEqual(raw,read('public/insects.csv'));
 assert.equal(rows.filter(r=>r.insect_id==='species-21798').length,0);
 assert.deepEqual(rows.find(r=>r.insect_id==='species-10084'),f.target.after);
 const old=projectToyamaiPriorRaw(raw,'insects',{strict:true});
 assert.equal(sha(old),f.raw_table.before_sha256);
 assert.deepEqual(projectToyamaiPriorRows(rows,'insects',{strict:true}),parse(old));
 assert.throws(()=>projectToyamaiPriorRaw(Buffer.concat([raw,Buffer.from('\n')]),'insects',{strict:true}));
 assert.throws(()=>projectToyamaiPriorRows([{...rows[0],notes:'tampered'},...rows.slice(1)],'insects',{strict:true}));
 for(const [table,spec] of Object.entries(f.raw_table.unchanged_tables)){
  const bytes=read('normalized_data/'+table+'.csv');
  assert.equal(sha(bytes),spec.sha256);assert.equal(parse(bytes).length,spec.rows);
 }
 for(const [table,expected] of [['hostplants',f.target.H],['general_notes',f.target.N]]){
  const dependent=parse(read('normalized_data/'+table+'.csv'));
  assert.deepEqual(dependent.filter(r=>r.insect_id===target.id),expected.map(r=>r.row));
  assert.equal(dependent.filter(r=>r.insect_id==='species-21798').length,0);
 }
});
test('six actually published routes redirect to the preserved same-language target, no invented routes',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'atlas-toyamai-'));
 try{
  for(const locale of ['ja','en']){
   const q=createLegacyRedirectQueue(),owners=new Map([[target.id,target]]);
   const paths=queueToyamaiRedirects({locale,canonicalById:owners,resolveTarget:i=>buildInsectPath(i,locale),legacyRedirects:q,publicDir:dir});
   assert.equal(paths.size,3);
   assert.equal(writeLegacyRedirects(q.redirects,{publicDir:dir,lang:locale,logPrefix:'toyamai-test',pageOptions:p=>({noindex:!p.endsWith('/index.html'),preserveQueryAndHash:p.endsWith('/index.html')})}),0);
   for(const r of f.routes.filter(x=>x.locale===locale)){
    const html=fs.readFileSync(path.join(dir,...r.outputPath.slice(1).split('/').map(decodeURIComponent)),'utf8');
    assert.ok(html.includes('href="'+r.canonical+'"'));
    assert.ok(html.includes('name="x-redirect-kind" content="taxonomy-merge"'));
    if(r.route.endsWith('/')){
     const script=html.match(/<script>([\s\S]*?)<\/script>/)[1], got=[];
     runInNewContext(script,{URL,window:{location:{origin:'https://orau98.github.io',search:'?a=%26',hash:'#test',replace:u=>got.push(u)}}});
     assert.deepEqual(got,[new URL(r.target,'https://orau98.github.io').href+'?a=%26#test']);
    }
   }
   assert.throws(()=>queueToyamaiRedirects({locale,canonicalById:owners,resolveTarget:i=>buildInsectPath(i,locale),legacyRedirects:q,publicDir:dir}),/Conflicting Toyamai/);
  }
  for(const p of f.probe404){
   const file=p.endsWith('/')?p+'index.html':p;
   assert.equal(fs.existsSync(path.join(dir,...file.slice(1).split('/').map(decodeURIComponent))),false,p);
  }
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('old scientific alias maps to target in SPA and suggestions for both languages',()=>{
 for(const term of ['Agrilus toyamai','Agrilus toyamai Y.Kurosawa, 1985']){
  assert.equal(findInsectByRouteName([target],term,'beetle'),target);
  for(const locale of ['ja','en']){
   const suggestions=buildExplorerSuggestions({searchTerm:term,activeTab:'insects',locale,allInsects:[target],insectImageIndex:{imageNames:new Set(),imageExtensions:new Map(),normalizedEntries:new Map()}});
   assert.deepEqual(suggestions.filter(s=>s.detailPath).map(s=>s.detailPath),[buildInsectPath(target,locale)]);
  }
 }
});

test('query-preserving beetle allowlist is exact and same-origin',()=>{
 const real='https://orau98.github.io'+buildInsectPath(target,'ja');
 const args={lang:'ja',title:'test',redirectKind:'taxonomy-merge',noindex:false,preserveQueryAndHash:true};
 assert.doesNotThrow(()=>buildLegacyRedirectHtml({...args,targetUrl:real}));
 for(const url of ['https://orau98.github.io/beetle/other/','https://evil.example'+buildInsectPath(target,'ja'),real+'?redirect=evil',real+'#evil','https://orau98.github.io/beetle/%2F'+encodeURIComponent(target.name)+'/','https://user@orau98.github.io'+buildInsectPath(target,'ja'),'https://orau98.github.io/en'+buildInsectPath(target,'ja')]){
  assert.throws(()=>buildLegacyRedirectHtml({...args,targetUrl:url}),/Unsafe structural redirect target/);
 }
});

test('postbuild preserves the four exact clean redirect shells and hreflang retains both actual canonical owners',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'atlas-toyamai-postbuild-')),cwd=process.cwd();
 const ja=f.routes.find(r=>r.locale==='ja').canonical,en=f.routes.find(r=>r.locale==='en').canonical;
 const recordsByPath=new Map(),pageStates=new Map(),indexableRecords=new Map(),cleanPages=new Map();
 const alternates=[{hreflang:'ja',href:ja},{hreflang:'en',href:en}];
 try{
  process.chdir(dir);fs.mkdirSync('dist');fs.writeFileSync('dist/index.html','<!DOCTYPE html><html><head><title>Test</title></head><body><div id="root"></div></body></html>');
  const clean=[];
  for(const r of f.routes){
   const source=buildLegacyRedirectHtml({lang:r.locale,title:'Agrilus toyamai',targetUrl:r.canonical,noindex:r.route.endsWith('.html'),redirectKind:'taxonomy-merge',preserveQueryAndHash:r.route.endsWith('/')});
   if(r.route.endsWith('/')){const file=path.join('dist',...r.outputPath.slice(1).split('/').map(decodeURIComponent));fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,source);clean.push([file,source]);continue;}
   const targetPath=r.locale==='ja'?'/meta/beetle/species-10084.html':f.target_en_meta.path;
   const html='<!DOCTYPE html><html lang="'+r.locale+'"><head><meta name="robots" content="index, follow"><link rel="canonical" href="'+r.canonical+'">'+alternates.map(a=>'<link rel="alternate" hreflang="'+a.hreflang+'" href="'+a.href+'">').join('')+'<title>Canonical</title></head><body><div id="root">content</div></body></html>';
   const compat=buildLegacyMetaCompatibilityShell({cleanHtml:html,sourceHtml:source,sourcePath:r.route,targetPath:r.target});
   assert.ok(hasNoindexRobotsMeta(compat));
   assert.ok(compat.includes('window.__LEGACY_META_TARGET_PATH__ = '+JSON.stringify(r.target)));
   const targetRecord={canonical:r.canonical,robots:'index, follow',alternates},oldRecord={canonical:r.canonical,robots:'noindex, follow',alternates:[]};
   recordsByPath.set('dist'+targetPath,targetRecord);recordsByPath.set('dist'+r.route,oldRecord);pageStates.set(r.canonical,oldRecord);indexableRecords.set(r.canonical,targetRecord);cleanPages.set(r.canonical,html);
  }
  ensureInsectProfileRouteShells(()=>{throw Error('Retired redirect cannot render as a profile');});
  assert.equal(clean.length,4);for(const [file,source] of clean)assert.equal(fs.readFileSync(file,'utf8'),source);
  const input={recordsByPath,pageStates,indexableRecords,readCleanHref:href=>cleanPages.get(href)};
  assert.deepEqual(verifyToyamaiHreflangOwners(input),[[ja,indexableRecords.get(ja)],[en,indexableRecords.get(en)]]);
  assert.throws(()=>verifyToyamaiHreflangOwners({...input,readCleanHref:()=>''}),/actual clean owner/);
 }finally{process.chdir(cwd);fs.rmSync(dir,{recursive:true,force:true});}
});
