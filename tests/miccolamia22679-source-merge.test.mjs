import {readPendingEightSolo} from '../scripts/lib/pendingEightHistory.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import Papa from 'papaparse';
import { readMiccolamiaAudit, projectMiccolamiaPriorRaw, projectMiccolamiaPriorRows } from '../scripts/lib/miccolamia22679History.mjs';
import { projectJournalPriorRaw, projectJournalPriorRows } from '../scripts/lib/journalSourceHistory.mjs';
import { queueMiccolamiaRedirects } from '../scripts/lib/miccolamia22679Redirects.mjs';
import { createLegacyRedirectQueue, writeLegacyRedirects } from '../scripts/lib/meta/legacyRedirects.mjs';
import { hasNoindexRobotsMeta } from '../scripts/lib/metaPageLinks.mjs';
import { convertNormalizedDataToStandardFormat } from '../src/utils/normalizedDataParser.js';
import { buildExplorerSuggestions } from '../src/utils/explorerSuggestions.js';
import { buildInsectPath } from '../src/utils/insectSlug.js';
import { normalizeHostRecord } from '../src/utils/hostRecord.js';
import { isPlantHostRecord } from '../src/utils/hostResource.js';
import { buildInsectRecords } from '../scripts/lib/meta/ja/insectRecords.mjs';

const read = f => readPendingEightSolo(f,fs.readFileSync(new URL('../' + f, import.meta.url)),'atlas-miccolamia22679-future-draft');
const sha = b => createHash('sha256').update(b).digest('hex');
const parse = b => { const result = Papa.parse(b.toString(), { header: true, skipEmptyLines: true }); assert.deepEqual(result.errors, []); return result.data; };
const audit = readMiccolamiaAudit(), table = audit.tables.insects;
const oldId = 'species-22679', ownerId = 'species-22678';
const current = read('normalized_data/insects.csv');
const rows = parse(current);

test('exact source based synonym retires only legacy I, no host or note mutation, full inverse', () => {
  assert.equal(sha(current), table.afterSha);
  assert.deepEqual(current, read('public/insects.csv'));
  const previous = projectMiccolamiaPriorRaw(current, 'insects', { strict: true });
  assert.equal(sha(previous), table.beforeSha);
  assert.deepEqual(projectMiccolamiaPriorRows(rows, 'insects', { strict: true }), parse(previous));
  assert.equal(rows.length, table.afterRows);
  assert.deepEqual(rows.find(r => r.insect_id === ownerId), table.ownerAfter);
  assert.ok(!rows.some(r => r.insect_id === oldId));
  assert.deepEqual(table.ownerAfter, { ...table.ownerBefore, synonyms: table.legacyBefore.scientific_name, other_names: table.legacyBefore.other_names });
  for (const key of ['hostplants','general_notes']) {
    const bytes = read('normalized_data/' + key + '.csv');
    assert.deepEqual(bytes, read('public/' + key + '.csv'));
    assert.equal(sha(bytes), audit.tables[key].beforeSha);
    const dep = parse(bytes).filter(r => [oldId,ownerId].includes(r.insect_id));
    assert.deepEqual(dep, audit.tables[key].dependencies.map(d => d.row));
    assert.ok(!dep.some(r => r.insect_id === oldId));
  }
  assert.equal(sha(read('normalized_data/plant_species_identification.csv')), 'd67e9f1a77f968c807abc4dcf86f31b7439380617845fd89632855d73d181bf8');
  assert.throws(() => projectMiccolamiaPriorRaw(Buffer.concat([current,Buffer.from('\n')]),'insects',{strict:true}));
  assert.throws(() => projectMiccolamiaPriorRows(rows.slice(1),'insects',{strict:true}));
  assert.throws(() => projectMiccolamiaPriorRows(rows.map(r => r.insect_id===ownerId?{...r,other_names:''}:r),'insects',{strict:true}));
  assert.throws(() => projectMiccolamiaPriorRows([...rows,table.legacyBefore],'insects',{strict:true}));
  assert.deepEqual(projectJournalPriorRaw(current,'insects',{strict:true}), projectJournalPriorRaw(previous,'insects',{strict:true}));
  assert.deepEqual(projectJournalPriorRows(rows,'insects',{strict:true}), projectJournalPriorRows(parse(previous),'insects',{strict:true}));
});

test('true synonym and old vernacular resolve only to unchanged canonical owner, H remains feeding role', () => {
  const H = audit.tables.hostplants.dependencies.map(x => x.row);
  const before = convertNormalizedDataToStandardFormat([table.ownerBefore,table.legacyBefore],H,[]).longhornbeetles;
  const after = convertNormalizedDataToStandardFormat([table.ownerAfter],H,[]).longhornbeetles;
  assert.equal(before.length,2); assert.equal(after.length,1);
  const target = after[0], old = before.find(i=>i.id===oldId), beforeOwner = before.find(i=>i.id===ownerId);
  assert.equal(old.name,'シロチビコブカミキリ');
  assert.equal(target.name,beforeOwner.name);
  assert.equal(target.scientificName,beforeOwner.scientificName);
  assert.deepEqual(target.hostPlantsDetailed,beforeOwner.hostPlantsDetailed);
  assert.equal(target.hostPlantsDetailed.length,1);
  assert.ok(isPlantHostRecord(normalizeHostRecord(H[0])));
  assert.equal(target.alternativeNames,'シロチビコブカミキリ');
  assert.equal(target.synonyms,table.legacyBefore.scientific_name);
  for (const locale of ['ja','en']) for (const term of [old.name,'Miccolamia palurae',old.scientificName]) {
    const suggestions = buildExplorerSuggestions({searchTerm:term,activeTab:'insects',locale,allInsects:after,insectImageIndex:{imageNames:new Set(),imageExtensions:new Map(),normalizedEntries:new Map()}});
    assert.deepEqual(suggestions.filter(i=>i.detailPath).map(i=>i.detailPath),[buildInsectPath(target,locale)],term);
  }
  const staticBefore=buildInsectRecords({insectsData:[table.ownerBefore,table.legacyBefore],hostplantsData:H,generalNotesData:[]});
  const staticAfter=buildInsectRecords({insectsData:[table.ownerAfter],hostplantsData:H,generalNotesData:[]});
  assert.equal(staticAfter.insects.length,1);
  assert.deepEqual(staticAfter.insects[0].hostPlantsDetailed,staticBefore.insects.find(i=>i.id===ownerId).hostPlantsDetailed);
  assert.equal(staticAfter.insects[0].alternativeNames,'シロチビコブカミキリ');
  for(const owners of staticAfter.hostPlantsMap.values()) assert.deepEqual(owners.map(i=>i.id),[ownerId]);
});

test('exact four observed old redirects, same locale canonical target, sitemap exclusion and no unrelated outputs', t => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'miccolamia-route-test-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const target={id:ownerId,name:'チビコブカミキリ',scientificName:table.ownerAfter.scientific_name,type:'longhornbeetle'};
  const owners=new Map([[ownerId,target]]);
  const source=read('scripts/generate-sitemap-split.js').toString();
  const match=source.match(/function isNonCanonicalPage\(filePath\) \{[\s\S]*?\n\}/);
  assert.ok(match);
  const sitemapExcludes=runInNewContext('('+match[0]+')',{fs,hasNoindexRobotsMeta});
  let count=0;
  for(const locale of ['ja','en']){
    const q=createLegacyRedirectQueue();
    const args={locale,canonicalById:owners,resolveTarget:i=>buildInsectPath(i,locale),legacyRedirects:q,publicDir:dir};
    const paths=queueMiccolamiaRedirects(args);
    assert.equal(paths.size,2);assert.equal(q.redirects.size,2);
    assert.throws(()=>queueMiccolamiaRedirects(args),/Conflicting Miccolamia/);
    assert.throws(()=>queueMiccolamiaRedirects({...args,canonicalById:new Map(),legacyRedirects:createLegacyRedirectQueue()}),/Unexpected Miccolamia/);
    assert.equal(writeLegacyRedirects(q.redirects,{publicDir:dir,lang:locale,logPrefix:'test',pageOptions:p=>({noindex:!p.endsWith('/index.html')})}),0);
    for(const p of paths){
      const file=path.join(dir,...p.slice(1).split('/').map(decodeURIComponent));
      const html=fs.readFileSync(file,'utf8');
      const canonical='https://orau98.github.io'+buildInsectPath(target,locale);
      assert.ok(html.includes('href="'+canonical+'"'));assert.ok(html.includes('content="0;url='+canonical+'"'));
      assert.match(html,/x-redirect-kind" content="taxonomy-merge"/);
      assert.equal(hasNoindexRobotsMeta(html),!p.endsWith('/index.html'));
      assert.equal(sitemapExcludes(file),true);
      count++;
    }
  }
  assert.equal(count,4);
  assert.equal(fs.existsSync(path.join(dir,'longhornbeetle','species-22679','index.html')),false);
  assert.ok(!fs.existsSync(path.join(dir,'en','longhornbeetle','Miccolamia palurae','index.html')));
});

import {verifyMiccolamiaHreflangOwners} from '../scripts/lib/miccolamiaHreflang.mjs';
test('exact Miccolamia obsolete meta does not displace verified indexed reciprocal clean locale owner',()=>{
  const name=table.ownerAfter.japanese_name;
  const hrefs=['/longhornbeetle/','/en/longhornbeetle/'].map(p=>'https://orau98.github.io'+p+encodeURIComponent(name)+'/');
  const alternates=hrefs.map((href,i)=>({href,hreflang:i?'en':'ja'}));
  const active=['/meta/longhornbeetle/species-22678.html','/en/meta/longhornbeetle/miccolamia-isomiccolamia-verrucosa-bates-1884.html'];
  const legacy=['/meta/longhornbeetle/species-22679.html','/en/meta/longhornbeetle/miccolamia-palurae-takakuwa-n-ohbayashi-1995.html'];
  const recordsByPath=new Map(),pageStates=new Map(),indexableRecords=new Map(),clean=new Map();
  for(const [i,href] of hrefs.entries()){
    const owner={canonical:href,robots:'index, follow',alternates},old={canonical:href,robots:'noindex, follow',alternates};
    recordsByPath.set('dist'+active[i],owner);recordsByPath.set('dist'+legacy[i],old);
    pageStates.set(href,old);indexableRecords.set(href,owner);
    clean.set(href,'<meta name="robots" content="index, follow"><link rel="canonical" href="'+href+'">'+alternates.map(a=>'<link rel="alternate" hreflang="'+a.hreflang+'" href="'+a.href+'">').join(''));
  }
  const args={recordsByPath,pageStates,indexableRecords,readCleanHref:href=>clean.get(href)};
  assert.deepEqual(verifyMiccolamiaHreflangOwners(args),[...indexableRecords]);
  assert.throws(()=>verifyMiccolamiaHreflangOwners({...args,readCleanHref:()=>''}),/actual indexed clean/);
  assert.throws(()=>verifyMiccolamiaHreflangOwners({...args,readCleanHref:href=>clean.get(href).replace('index, follow','noindex, follow')}),/actual indexed clean/);
  assert.throws(()=>verifyMiccolamiaHreflangOwners({...args,readCleanHref:href=>clean.get(href).replace('hreflang="en"','hreflang="xx"')}),/actual indexed clean/);
  const tamper=(path,changes)=>new Map(recordsByPath).set('dist'+path,{...recordsByPath.get('dist'+path),...changes});
  assert.throws(()=>verifyMiccolamiaHreflangOwners({...args,recordsByPath:tamper(active[1],{robots:'noindex, follow'})}),/metadata index/);
  assert.throws(()=>verifyMiccolamiaHreflangOwners({...args,recordsByPath:tamper(legacy[1],{canonical:hrefs[0]})}),/exact metadata owner/);
  assert.throws(()=>verifyMiccolamiaHreflangOwners({...args,recordsByPath:tamper(legacy[1],{robots:'index, follow'})}),/metadata index/);
  assert.throws(()=>verifyMiccolamiaHreflangOwners({...args,pageStates:new Map(pageStates).set(hrefs[1],{})}),/precise surviving owner/);
  assert.throws(()=>verifyMiccolamiaHreflangOwners({...args,indexableRecords:new Map(indexableRecords).set(hrefs[1],recordsByPath.get('dist'+legacy[1]))}),/precise surviving owner/);
});
