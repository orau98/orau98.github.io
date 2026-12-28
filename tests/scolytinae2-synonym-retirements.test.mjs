import {readPendingEightSolo} from '../scripts/lib/pendingEightHistory.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import Papa from 'papaparse';
import {readScolytinae2Audit,projectScolytinae2PriorRaw,projectScolytinae2PriorRows} from '../scripts/lib/scolytinae2History.mjs';
import {queueScolytinae2Redirects} from '../scripts/lib/scolytinae2Redirects.mjs';
import {verifyScolytinae2HreflangOwners} from '../scripts/lib/scolytinae2Hreflang.mjs';
import {createLegacyRedirectQueue,writeLegacyRedirects} from '../scripts/lib/meta/legacyRedirects.mjs';
import {buildInsectPath,findInsectByRouteName} from '../src/utils/insectSlug.js';
import {resolveInsectDetail} from '../src/utils/insectDetailRoute.js';
import {getSearchMatchTier,SEARCH_MATCH_TIER} from '../src/utils/searchRelevance.js';
import {buildInsectImageBaseCandidates,buildNormalizedEntries,resolveImageBaseCandidates} from '../src/utils/insectImageResolver.js';
const read=p=>readPendingEightSolo(p,fs.readFileSync(new URL('../'+p,import.meta.url)),'atlas-sc2-future-draft');
const f=readScolytinae2Audit(),sha=b=>createHash('sha256').update(b).digest('hex');
const parse=b=>{const p=Papa.parse(b.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const raw=read('normalized_data/insects.csv'),rows=parse(raw),by=new Map(rows.map(r=>[r.insect_id,r]));
const ownerProfiles=new Map(f.table.owners.map(o=>[o.id,{id:o.id,name:o.after.japanese_name,routeName:o.after.japanese_name,scientificName:o.after.scientific_name,synonyms:o.after.synonyms,other_names:o.after.other_names,type:'barkbeetle'}]));
test('only two retired catalog rows and two owners changed, no H/N relations, raw and parsed inverse exact',()=>{
  assert.equal(sha(raw),f.table.after_sha256);
  assert.equal(rows.length,10071);
  assert.deepEqual(raw,read('public/insects.csv'));
  const prior=projectScolytinae2PriorRaw(raw,'insects',{strict:true});
  assert.equal(sha(prior),f.table.before_sha256);
  assert.deepEqual(projectScolytinae2PriorRows(rows,'insects',{strict:true}),parse(prior));
  assert.deepEqual(projectScolytinae2PriorRaw(prior,'insects',{strict:true}),prior);
  assert.throws(()=>projectScolytinae2PriorRaw(Buffer.concat([raw,Buffer.from('\n')]),'insects',{strict:true}));
  assert.throws(()=>projectScolytinae2PriorRows(rows.map((r,i)=>i?r:{...r,notes:'wrong'}),'insects',{strict:true}));
  const beforeBy=new Map(parse(prior).map(r=>[r.insect_id,r]));
  for(const old of f.table.retired){assert.equal(by.has(old.id),false);assert.deepEqual(beforeBy.get(old.id),old.before);}
  for(const owner of f.table.owners){assert.deepEqual(by.get(owner.id),owner.after);assert.deepEqual(beforeBy.get(owner.id),owner.before);}
  for(const [file,expected] of Object.entries(f.unchanged))assert.equal(sha(read(file)),expected,file);
  const related=new Set([...f.table.owners,...f.table.retired].map(r=>r.id));
  for(const table of ['hostplants','general_notes'])assert.equal(parse(read('normalized_data/'+table+'.csv')).filter(r=>related.has(r.insect_id)).length,0);
});
test('eight exact obsolete page redirects; fixed same-language targets, no guessed new routes or cross-domain redirect',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sc2-redirects-'));
  try{
    for(const locale of ['ja','en']){
      const q=createLegacyRedirectQueue();
      const urls=queueScolytinae2Redirects({locale,canonicalById:ownerProfiles,resolveTarget:i=>buildInsectPath(i,locale),legacyRedirects:q,publicDir:dir});
      assert.equal(urls.size,4);assert.equal(q.redirects.size,4);
      assert.equal(writeLegacyRedirects(q.redirects,{publicDir:dir,lang:locale,logPrefix:'sc2-test',pageOptions:r=>({noindex:urls.has(r)})}),0);
      for(const r of f.redirects.filter(r=>r.locale===locale)){
        const html=fs.readFileSync(path.join(dir,...r.outputPath.slice(1).split('/').map(decodeURIComponent)),'utf8');
        assert.ok(html.includes('href="'+r.canonical+'"'));
        assert.match(html,/noindex, follow/);assert.match(html,/taxonomy-merge/);
        assert.ok(html.includes('<html lang="'+locale+'">'));
        const dest=[],script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
        runInNewContext(script,{window:{location:{replace:u=>dest.push(u),search:'?next=https://evil.example',hash:'#x'}}});
        assert.deepEqual(dest,[r.canonical]);
      }
      for(const o of f.table.retired)assert.equal(fs.existsSync(path.join(dir,...(locale==='en'?['en']:[]),'barkbeetle',o.id,'index.html')),false);
      assert.throws(()=>queueScolytinae2Redirects({locale,canonicalById:ownerProfiles,resolveTarget:()=>'/evil/',legacyRedirects:createLegacyRedirectQueue(),publicDir:dir}),/Unsafe/);
      assert.throws(()=>queueScolytinae2Redirects({locale,canonicalById:ownerProfiles,resolveTarget:i=>buildInsectPath(i,locale),legacyRedirects:createLegacyRedirectQueue(),publicDir:dir}),/Conflicting/);
    }
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('old ID, names, and true synonyms resolve exact owner in app only; old/new image matches stay empty',()=>{
  const profiles=[...ownerProfiles.values()];
  const imageExtensions=JSON.parse(read('public/image_extensions.json'));
  const imageNames=new Set(Object.keys(imageExtensions)),normalizedEntries=buildNormalizedEntries(imageNames,imageExtensions);
  const actual=p=>resolveImageBaseCandidates(buildInsectImageBaseCandidates(p,''),{imageExtensions,imageNames,normalizedEntries,includeUnresolved:false});
  for(const old of f.table.retired){
    const owner=ownerProfiles.get(old.owner_id);
    const names=[old.id,old.before.japanese_name,old.before.scientific_name,old.before.scientific_name.split(' ').slice(0,2).join(' '),...owner.synonyms.split('; ')];
    for(const name of names){
      assert.equal(resolveInsectDetail(profiles,name,'barkbeetle').resolvedInsectId,owner.id);
      assert.equal(findInsectByRouteName(profiles,name,'moth'),null);
    }
    for(const name of owner.synonyms.split('; '))assert.equal(getSearchMatchTier({scientificNames:[owner.scientificName,...owner.synonyms.split('; ')]},name),SEARCH_MATCH_TIER.EXACT);
    assert.deepEqual(actual({name:old.before.japanese_name,scientificName:old.before.scientific_name}),[]);
    assert.deepEqual(actual(owner),[]);
  }
});
test('hreflang noindex aliases cannot displace the verified clean locale owner; reject unsafe target states',()=>{
  const recordsByPath=new Map(), pageStates=new Map(),indexableRecords=new Map(),clean=new Map();
  for(const o of f.table.owners){
    const loc=f.survivorRoutes.filter(r=>r.id===o.id&&r.route.endsWith('.html'));
    const alternates=loc.map(r=>({hreflang:r.locale,href:r.canonical}));
    for(const r of loc){
      const old=f.redirects.find(x=>x.targetId===r.id&&x.locale===r.locale&&x.route.endsWith('.html'));
      const current={canonical:r.canonical,robots:'index, follow',alternates};
      const alias={canonical:r.canonical,robots:'noindex, follow',alternates:[]};
      recordsByPath.set('dist'+r.route,current);recordsByPath.set('dist'+old.route,alias);pageStates.set(r.canonical,alias);indexableRecords.set(r.canonical,current);
      clean.set(r.canonical,'<link rel="canonical" href="'+r.canonical+'">'+alternates.map(a=>'<link rel="alternate" hreflang="'+a.hreflang+'" href="'+a.href+'">').join(''));
    }
  }
  const args={recordsByPath,pageStates,indexableRecords,readCleanHref:url=>clean.get(url)};
  assert.equal(verifyScolytinae2HreflangOwners(args).length,4);
  assert.throws(()=>verifyScolytinae2HreflangOwners({...args,readCleanHref:()=>''}),/actual clean locale target/);
});

import {verifyScolytinae2NoindexCleanRedirects} from '../scripts/lib/scolytinae2Hreflang.mjs';
test('exact four historical SC2 clean aliases require noindex and exact same-locale indexed refresh target',()=>{
  const aliases=new Map(),targets=new Map();
  for(const r of f.redirects.filter(r=>r.route.endsWith('/'))){
    aliases.set(decodeURIComponent(r.outputPath.slice(1)),
      '<meta name="robots" content="noindex, follow"><meta name="x-redirect-kind" content="taxonomy-merge"><link rel="canonical" href="'+r.canonical+'"><meta http-equiv="refresh" content="0;url='+r.canonical+'">');
    targets.set(r.canonical,'<meta name="robots" content="index, follow"><link rel="canonical" href="'+r.canonical+'">');
  }
  const args={readRoute:p=>aliases.get(p),readCleanHref:h=>targets.get(h)};
  const paths=verifyScolytinae2NoindexCleanRedirects(args);
  assert.deepEqual([...paths],[...aliases.keys()]);assert.equal(paths.size,4);assert.ok(!paths.has('barkbeetle/他の種/index.html'));
  for(const path of aliases.keys()){
    const mutate=fn=>verifyScolytinae2NoindexCleanRedirects({...args,readRoute:p=>p===path?fn(aliases.get(p)):aliases.get(p)});
    assert.throws(()=>mutate(()=>''),/exact noindex historical clean shell/);
    assert.throws(()=>mutate(s=>s.replace('noindex, follow','index, follow')),/exact noindex historical clean shell/);
    assert.throws(()=>mutate(s=>s.replace('taxonomy-merge','other')),/exact noindex historical clean shell/);
    assert.throws(()=>mutate(s=>s.replace('0;url=','1;url=')),/exact historical canonical and refresh/);
    assert.throws(()=>mutate(s=>s.replace('https://orau98.github.io','https://example.invalid')),/exact historical canonical and refresh/);
  }
  assert.throws(()=>verifyScolytinae2NoindexCleanRedirects({...args,readCleanHref:()=>''}),/actual indexed target/);
  assert.throws(()=>verifyScolytinae2NoindexCleanRedirects({...args,readCleanHref:h=>targets.get(h).replace('index, follow','noindex, follow')}),/actual indexed target/);
});
