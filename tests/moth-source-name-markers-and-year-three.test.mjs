import {projectButterfly7HistoricRead} from './helpers/butterfly7-production-successor.mjs';
import test from 'node:test';import fs from 'node:fs';import crypto from 'node:crypto';import assert from 'node:assert/strict';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {buildInsectPath} from '../src/utils/insectSlug.js';
import {getPreviousInsectMetaSlug,getPreviousInsectRouteNames} from '../src/utils/insectScientificName.js';
import {slugifyScientificLabel} from '../scripts/lib/englishNaming.mjs';
const read=p=>projectButterfly7HistoricRead(p,fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const raw=read('../data/source_audits/moth-source-name-markers-and-year-three-2026-12-23.json'),f=JSON.parse(raw);
const rows=p=>toObjects(parseCsv(read(p))).map(({__recordIndex,...r})=>r);
const exact=(row,expected)=>Boolean(row)&&Object.keys(row).length===Object.keys(expected).length&&Object.entries(expected).every(([k,v])=>row[k]===v);
test('three original-image scientific name corrections retain all taxon identities and prior evidence',()=>{
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'1ba54535a6ead9cd46867de6015af8bee1e4282251b356f834952a7478f72ad2');
 assert.equal(read('../normalized_data/insects.csv'),read('../public/insects.csv'));
 const insects=rows('../normalized_data/insects.csv');
 const ids=new Map(insects.map(r=>[r.insect_id,r]));assert.equal(ids.size,10078);assert.ok(ids.has('species-22706'));assert.ok(!ids.has('species-22707'));
 assert.deepEqual(f.changes.map(c=>c.id),['species-0228','species-0305','species-2430']);
 for(const c of f.changes){
  assert.ok(exact(ids.get(c.id),c.after),c.id);
  assert.ok(c.evidence.image_sha256);
  assert.deepEqual(Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]),c.id==='species-2430'?['year','scientific_name']:['scientific_name']);
  if(c.id==='species-2430'){assert.equal(c.before.year,'1864');assert.equal(c.after.year,'1846');assert.equal(c.after.scientific_name,c.before.scientific_name.replace('1864','1846'));assert.ok(c.evidence.title_image_sha256);}
  else assert.equal(c.after.scientific_name,c.before.scientific_name.replace(/ comb\. nov\.$/,''));
  assert.ok(!exact(c.before,c.after));
  for(const [k,v] of Object.entries(c.after))assert.ok(!exact({...c.after,[k]:v+'tamper'},c.after),c.id+' '+k);
  assert.equal(insects.filter(r=>r.genus===c.after.genus&&r.species===c.after.species).length,1);
 }
});
test('two retired naming-act meta filenames remain technical redirects; corrected year preserves existing bare filename',()=>{
 for(const c of f.changes){
  const a=convertNormalizedDataToStandardFormat([c.before],[],[]).moths[0],b=convertNormalizedDataToStandardFormat([c.after],[],[]).moths[0];
  for(const locale of ['ja','en'])assert.equal(buildInsectPath(a,locale),buildInsectPath(b,locale));
  assert.equal(a.scientificFilename,b.scientificFilename);
  const old=slugifyScientificLabel(a.scientificName),next=slugifyScientificLabel(b.scientificName);
  if(c.id==='species-2430')assert.equal(old,next);
  else{assert.notEqual(old,next);assert.equal(getPreviousInsectMetaSlug(c.id),old);assert.deepEqual(getPreviousInsectRouteNames(c.id),[]);}
 }
});
