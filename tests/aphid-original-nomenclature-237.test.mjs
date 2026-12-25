import {projectButterfly4PriorCsv} from './helpers/a-butterfly4-successor.mjs';
import {projectAStruct4PriorCsv,aStruct4Fixture} from './helpers/a-struct4-successor.mjs';
import {projectAphidAuthor6Successor} from './helpers/aphid-author6-successor.mjs';
import {projectAphidAuthor31Successor} from './helpers/aphid-author31-successor.mjs';
import {projectOriginalAuthorSuccessor} from './helpers/original-author-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {aphidExact,aphidLedger,exactAphidRow,p0AphidSuccessors,additionalAphidSuccessor,standaloneAphidSuccessors,followingAphidSuccessor,projectAphidSuccessor} from './helpers/aphidNomenclatureSuccessor.mjs';
const load=relative=>{const raw=fs.readFileSync(new URL(relative,import.meta.url),'utf8');return relative.endsWith('/insects.csv')?projectButterfly4PriorCsv(raw):raw};
const normalized=load('../normalized_data/insects.csv');
const publicCopy=load('../public/insects.csv');
const rows=toObjects(parseCsv(projectAStruct4PriorCsv(normalized)));
const byId=new Map(rows.map(x=>[x.insect_id,x]));
test('237 aphid original-image nomenclature corrections hold in both mirrors and preserve the complete taxon ID set',()=>{
 assert.equal(normalized,publicCopy);
 assert.equal(rows.length,10079);
 assert.equal(rows.length,byId.size);
 for(const row of aphidLedger.changes) {
  assert.equal(row.before.insect_id,row.id);
  assert.equal(row.after.insect_id,row.id);
  assert.ok(row.evidence);
  assert.deepEqual(Object.keys(row.before).sort(),Object.keys(row.after).sort());
  const changed=Object.keys(row.before).filter(k=>row.before[k]!==row.after[k]).sort();
  assert.deepEqual(changed,[...row.fields].sort(),row.id);
  assert.ok(exactAphidRow(projectOriginalAuthorSuccessor(projectAphidAuthor31Successor(projectAphidAuthor6Successor(byId.get(row.id),row.after),row.after),row.after,'aphid237'),row.after),row.id);
  assert.equal(exactAphidRow(row.before,row.after),false,row.id+' rollback');
  for(const field of changed) assert.equal(exactAphidRow({...row.after,[field]:row.before[field]},row.after),false,row.id+' partial rollback '+field);
 }
});
test('the seven predecessor seals admit only the complete new image-supported row; all individual field mutations fail',()=>{
 for(const id of [...p0AphidSuccessors,additionalAphidSuccessor]) {
  const s=aphidExact.get(id);
  const approved=id===additionalAphidSuccessor?s.before:{subfamily_jp:'亜科'};
  assert.deepEqual(projectAphidSuccessor(byId.get(id),id,approved),s.before);
  assert.throws(()=>projectAphidSuccessor(s.before,id,approved),{name:'AssertionError'},id+' rollback');
  for(const [field,value] of Object.entries(s.after)) assert.throws(()=>projectAphidSuccessor({...s.after,[field]:value+'__tampered__'},id,approved),{name:'AssertionError'},id+' '+field);
 }
});

import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {buildInsectPath,findInsectByRouteName} from '../src/utils/insectSlug.js';
import {getPreviousInsectMetaSlug,getPreviousInsectRouteNames} from '../src/utils/insectScientificName.js';
import {slugifyScientificLabel} from '../scripts/lib/englishNaming.mjs';
import previousInsectMetaSlugs from '../scripts/lib/previousInsectMetaSlugs.json' with {type:'json'};
test('historical Japanese and English aphid routes are preserved without changing species IDs',()=>{
 const old=convertNormalizedDataToStandardFormat(rows.map(x=>aphidExact.get(x.insect_id)?.before||x),[],[]).aphids;
 const current=convertNormalizedDataToStandardFormat(rows,[],[]).aphids;
 const afterById=new Map(current.map(x=>[x.id,x]));
 const successor=aStruct4Fixture.changes.find(x=>x.id==='species-21371');
 assert.equal(getPreviousInsectMetaSlug(successor.id),successor.route.metaSlug);
 assert.equal(previousInsectMetaSlugs[successor.id],undefined);
 const historicalMetaSlugs={...previousInsectMetaSlugs,[successor.id]:successor.route.metaSlug};
 const meta=x=>historicalMetaSlugs[x.id]||slugifyScientificLabel(x.scientificName);
 const oldChangedRoutes=[],oldChangedMeta=[];
 for(const before of old){
  const after=afterById.get(before.id);
  assert.ok(after,before.id);
  const key=before.routeName||before.name;
  for(const language of ['ja','en']) if(buildInsectPath(before,language)!==buildInsectPath(after,language)){
   assert.ok(getPreviousInsectRouteNames(before.id).includes(key),before.id);
   assert.equal(findInsectByRouteName(current,key,'aphid')?.id,before.id);
   if(language==='ja') oldChangedRoutes.push(before.id);
  }
  if(meta(before)!==meta(after)){
   oldChangedMeta.push(before.id);
   assert.equal(getPreviousInsectMetaSlug(before.id),meta(before));
   assert.equal(old.filter(x=>meta(x)===meta(before)).length,1);
   assert.equal(current.filter(x=>meta(x)===meta(before)).length,0);
  }
 }
 assert.deepEqual(oldChangedRoutes.sort(),['species-21513','species-23130']);
 assert.deepEqual(oldChangedMeta.sort(),['species-21008','species-21040','species-21097','species-21513']);
});

test('six additional historical full-row seals project only the exact subfamily Japanese name successor',()=>{
 const standalone=JSON.parse(load('../data/source_audits/dec23-standalone-nomenclature-stage-2026-12-23.json')).insect_changes;
 const following=JSON.parse(load('../data/source_audits/following-original-insects-2026-12-23.json')).changes;
 assert.deepEqual(new Set(standalone.filter(x=>aphidExact.has(x.id)).map(x=>x.id)),standaloneAphidSuccessors);
 assert.deepEqual(following.filter(x=>aphidExact.has(x.id)).map(x=>x.id),[followingAphidSuccessor]);
 for(const old of [...standalone.filter(x=>standaloneAphidSuccessors.has(x.id)),following.find(x=>x.id===followingAphidSuccessor)]){
  const next=aphidExact.get(old.id);
  assert.deepEqual(next.before,old.after,old.id);
  assert.deepEqual(next.after,{...next.before,subfamily_jp:'アブラムシ亜科'},old.id);
  assert.deepEqual(projectAphidSuccessor(byId.get(old.id),old.id,old.after),old.after);
  assert.throws(()=>projectAphidSuccessor(next.before,old.id,old.after),{name:'AssertionError'},old.id+' rollback');
  for(const [field,value] of Object.entries(next.after))assert.throws(()=>projectAphidSuccessor({...next.after,[field]:value+'__tampered__'},old.id,old.after),{name:'AssertionError'},old.id+' '+field);
 }
});
