import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Papa from 'papaparse';
import {createHash} from 'node:crypto';
import {projectCryptocephalusScopeRaw,projectCryptocephalusScopeRows,projectCryptocephalusScopeTechnical,readCryptocephalusScope,verifyCryptocephalusScopeState} from '../scripts/lib/cryptocephalusScopeHistory.mjs';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {assignInsectRouteNames} from '../scripts/lib/dataLiteRecords.mjs';
import {buildInsectPath,findInsectByRouteName} from '../src/utils/insectSlug.js';
import {getPreviousInsectMetaSlug,getPreviousInsectRouteNames} from '../src/utils/insectScientificName.js';
import {slugifyScientificLabel} from '../scripts/lib/englishNaming.mjs';
import {createUniqueSlug} from '../scripts/lib/meta/en/siteFiles.mjs';
import previousSlugs from '../scripts/lib/previousInsectMetaSlugs.json' with {type:'json'};
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url));
const parse=b=>{const p=Papa.parse(b.toString(),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const sha=x=>createHash('sha256').update(x).digest('hex');
const seal=readCryptocephalusScope();
const tables=Object.keys(seal.tables);
test('Cryptocephalus approved 2 names, 3 moves and 12 retirements: exact full-file inverse, mirrors and preserved independent rows',()=>{
 verifyCryptocephalusScopeState(read);
 const route=seal.routeHistory,routeBytes=read(route.file);
 assert.equal(sha(routeBytes),route.afterSHA);
 assert.equal(sha(projectCryptocephalusScopeTechnical(route.file,routeBytes,{strict:true})),route.beforeSHA);
 assert.throws(()=>projectCryptocephalusScopeTechnical(route.file,Buffer.concat([routeBytes,Buffer.from('INVALID')]),{strict:true}));
 for(const t of tables){
  const f='normalized_data/'+t+'.csv',raw=read(f),prior=projectCryptocephalusScopeRaw(f,raw,{strict:true}),rows=parse(raw),old=parse(prior),p=seal.tables[t];
  assert.equal(sha(raw),p.afterSHA);assert.equal(sha(prior),p.beforeSHA);
  assert.deepEqual(projectCryptocephalusScopeRows(rows,t,{strict:true}),old);
  assert.deepEqual(projectCryptocephalusScopeRows(old,t,{strict:true}),old);
  assert.throws(()=>projectCryptocephalusScopeRaw(f,raw.subarray(0,-1),{strict:true}));
  assert.throws(()=>verifyCryptocephalusScopeState(file=>file===f?prior:read(file)));
  assert.throws(()=>verifyCryptocephalusScopeState(file=>[f,'public/'+t+'.csv'].includes(file)?prior:read(file)));
  const changed=Buffer.from(raw.toString().replace(p.changes.find(c=>c.afterLine).afterLine,p.changes.find(c=>c.afterLine).beforeLine));
  assert.throws(()=>projectCryptocephalusScopeRaw(f,changed,{strict:true}));
  assert.throws(()=>projectCryptocephalusScopeRows([...rows].reverse(),t,{strict:true}));
  for(const c of p.preserved)assert.deepEqual(rows.find(r=>(r.record_id||r.insect_id)===c.id),c.row);
  const byId=new Map(rows.map(r=>[r.record_id||r.insect_id,r])),changes=new Map(p.changes.map(c=>[c.id,c]));
  for(const r of old){const id=r.record_id||r.insect_id;const c=changes.get(id);assert.deepEqual(byId.get(id),c?(c.afterRow||undefined):r);}
  assert.equal(old.length-rows.length,t==='hostplants'?8:t==='general_notes'?4:0);
 }
 const h=seal.tables.hostplants,n=seal.tables.general_notes;
 assert.equal(h.changes.filter(c=>c.afterRow).length,2);assert.equal(n.changes.filter(c=>c.afterRow).length,1);
 for(const c of [...h.changes,...n.changes].filter(c=>c.afterRow))assert.deepEqual(c.afterRow,{...c.beforeRow,insect_id:'species-H598'});
});
test('All 10069 owner IDs and JA/EN routes survive, unaffected owner records and metadata slugs exact',()=>{
 const current=t=>parse(read('normalized_data/'+t+'.csv'));
 const prior=t=>parse(projectCryptocephalusScopeRaw('normalized_data/'+t+'.csv',read('normalized_data/'+t+'.csv'),{strict:true}));
 const convert=get=>{const out=convertNormalizedDataToStandardFormat(...tables.map(get));assignInsectRouteNames(out);return Object.values(out).flat();};
 const a=convert(prior),b=convert(current),am=new Map(a.map(r=>[r.id,r])),bm=new Map(b.map(r=>[r.id,r]));
 assert.equal(am.size,10069);assert.deepEqual([...am.keys()].sort(),[...bm.keys()].sort());
 const affected=new Set(['species-H590','species-H598','species-H599','species-H600','species-H601','species-H964','species-H965']);
 for(const [id,p] of am){const q=bm.get(id);for(const locale of ['ja','en'])assert.equal(buildInsectPath(p,locale),buildInsectPath(q,locale),id);
  if(!affected.has(id))assert.deepEqual(q,p,id);
 }
 const meta=insects=>{const used=new Map();return new Map(insects.map(i=>{if(!used.has(i.type))used.set(i.type,new Set());const set=used.get(i.type);return [i.id,createUniqueSlug(previousSlugs[i.id]||slugifyScientificLabel(i.scientificName)||i.id,set,i.type+'-'+(set.size+1))];}));};
 const old=meta(a),now=meta(b);
 for(const [id,slug] of old)if(!['species-H590','species-H598'].includes(id))assert.equal(now.get(id),slug,id);
 assert.equal(old.get('species-H590'),'cryptocephalus-japonicus');assert.equal(old.get('species-H598'),'cryptocephalus-japonicus-2');
 assert.equal(getPreviousInsectMetaSlug('species-H590'),old.get('species-H590'));assert.equal(getPreviousInsectMetaSlug('species-H598'),old.get('species-H598'));
 assert.equal([...now.values()].includes(old.get('species-H590')),false);assert.equal([...now.values()].includes(old.get('species-H598')),false);
 assert.deepEqual(getPreviousInsectRouteNames('species-H590'),['Cryptocephalus japonicus']);assert.deepEqual(getPreviousInsectRouteNames('species-H598'),[]);
 assert.equal(findInsectByRouteName(b,'Cryptocephalus japonicus','leafbeetle').id,'species-H590');
 for(const id of ['species-H598','species-H590'])assert.deepEqual(bm.get(id).synonyms,am.get(id).synonyms);
});
