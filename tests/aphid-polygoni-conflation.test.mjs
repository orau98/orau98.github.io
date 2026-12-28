import {readPendingEightSolo} from '../scripts/lib/pendingEightHistory.mjs';
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import Papa from 'papaparse';
import {readAphidPolygoniAudit,projectAphidPolygoniRaw,projectAphidPolygoniRows,projectAphidPolygoniTechnical} from '../scripts/lib/aphidPolygoniHistory.mjs';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {buildInsectPath,findInsectByRouteName} from '../src/utils/insectSlug.js';
import {getPreviousInsectRouteNames,getPreviousInsectMetaSlug} from '../src/utils/insectScientificName.js';
import {slugifyScientificLabel} from '../src/utils/englishNaming.js';
import {getExactHistoricalInsectSearchOwner,getHistoricalInsectSearchTerms} from '../src/utils/historicalInsectSearchTerms.js';
import {buildExplorerSuggestions} from '../src/utils/explorerSuggestions.js';
import {getSearchMatchTier,SEARCH_MATCH_TIER} from '../src/utils/searchRelevance.js';
const sha=x=>createHash('sha256').update(x).digest('hex');
const rowSha=r=>sha(JSON.stringify(Object.fromEntries(Object.keys(r).sort().map(k=>[k,r[k]]))));
const read=p=>readPendingEightSolo(p,fs.readFileSync(new URL('../'+p,import.meta.url)),'atlas-I21509-future-draft');
const parse=b=>{const p=Papa.parse(b.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const f=readAphidPolygoniAudit(),raw=read('normalized_data/insects.csv'),rows=parse(raw),prior=projectAphidPolygoniRaw(raw,'insects',{strict:true}),old=parse(prior),x=f.insects.row;
test('taxon correction has exact scope, unchanged H/N owner and byte-identical mirrors',()=>{
 assert.equal(sha(raw),f.insects.after_sha256);assert.deepEqual(raw,read('public/insects.csv'));assert.equal(sha(prior),f.insects.before_sha256);
 assert.equal(rows.length,f.insects.count);assert.equal(new Set(rows.map(r=>r.insect_id)).size,rows.length);
 assert.deepEqual(projectAphidPolygoniRows(rows,'insects',{strict:true}),old);assert.deepEqual(rows,old.map(r=>r.insect_id===x.id?x.after:r));
 for(const [p,h] of Object.entries(f.protected_sha256))assert.equal(sha(read(p)),h,p);
 for(const [table,k] of [['hostplants','H'],['general_notes','N']]){
  const deps=parse(read('normalized_data/'+table+'.csv')).filter(r=>r.insect_id===x.id);assert.equal(deps.length,1);assert.equal(deps[0].record_id,f.dependencies[k].id);assert.equal(rowSha(deps[0]),f.dependencies[k].sha);
 }
 for(const [field,value] of Object.entries(x.after))assert.throws(()=>projectAphidPolygoniRows(rows.map(r=>r.insect_id===x.id?{...r,[field]:value+'__tampered__'}:r),'insects',{strict:true}));
 assert.throws(()=>projectAphidPolygoniRaw(Buffer.concat([raw,Buffer.from('\n')]),'insects',{strict:true}));
});
test('old name paths are technical only; canonical and search use corrected taxon',()=>{
 const aphids=convertNormalizedDataToStandardFormat(rows,[],[]).aphids,owner=aphids.find(i=>i.id===x.id);
 assert.ok(owner);assert.equal(owner.name,x.after.japanese_name);assert.equal(owner.scientificName,x.after.scientific_name);
 const priorNames=[x.before.japanese_name+' (新称)',x.before.japanese_name];
 assert.deepEqual(getPreviousInsectRouteNames(x.id),priorNames);assert.equal(getPreviousInsectMetaSlug(x.id),'trichosiphonaphis-trichosiphonaphis-polygoni');assert.equal(slugifyScientificLabel(owner.scientificName),'trichosiphonaphis-xenomyzus-polygoni');
 for(const l of ['ja','en']){
  const canonical=(l==='en'?'/en':'')+'/aphid/'+encodeURIComponent(x.after.japanese_name)+'/';assert.equal(buildInsectPath(owner,l),canonical);
  for(const term of [...priorNames,x.before.scientific_name]){
   assert.notEqual(getExactHistoricalInsectSearchOwner(term),x.id);assert.ok(!JSON.stringify(getHistoricalInsectSearchTerms(x.id) || {}).includes(term));assert.ok(!JSON.stringify(owner).includes(term));
   const matches=buildExplorerSuggestions({searchTerm:term,activeTab:'insects',locale:l,allInsects:aphids,insectImageIndex:{imageNames:new Set(),imageExtensions:new Map(),normalizedEntries:new Map()}});
   assert.ok(!matches.some(s=>s.detailPath===canonical),term);
  }
  for(const term of priorNames)assert.equal(findInsectByRouteName(aphids,term,'aphid')?.id,x.id);
  const matches=buildExplorerSuggestions({searchTerm:x.after.japanese_name,activeTab:'insects',locale:l,allInsects:aphids,insectImageIndex:{imageNames:new Set(),imageExtensions:new Map(),normalizedEntries:new Map()}});
  assert.ok(matches.some(s=>s.detailPath===canonical));
 }
 assert.equal(getSearchMatchTier({names:[owner.name],scientificNames:[owner.scientificName]},x.before.japanese_name),SEARCH_MATCH_TIER.OTHER);
 assert.equal(aphids.filter(i=>i.name===x.after.japanese_name).length,1);assert.equal(aphids.filter(i=>slugifyScientificLabel(i.scientificName)==='trichosiphonaphis-xenomyzus-polygoni').length,1);
 for(const [p,v] of Object.entries(f.technical)){const bytes=read(p);assert.equal(sha(bytes),v.after_sha256);assert.equal(sha(projectAphidPolygoniTechnical(p,bytes,{strict:true})),v.before_sha256);assert.throws(()=>projectAphidPolygoniTechnical(p,Buffer.concat([bytes,Buffer.from('\n')]),{strict:true}));}
});
