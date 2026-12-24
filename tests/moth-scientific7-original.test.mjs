import {projectAWalkerButlerSc35PriorCsv} from './helpers/a-walker-butler-sc35-successor.mjs';
import {getMappedScientificFilename} from '../src/utils/insectImageMappings.js';
import {buildInsectImageBaseCandidates,resolveImageBaseCandidates} from '../src/utils/insectImageResolver.js';
import fs from 'node:fs';import test from 'node:test';import assert from 'node:assert/strict';import{parseCsv,toObjects,applyEdits}from '../scripts/lib/csvQuality.mjs';import{mothScientific7Fixture as f,projectMothScientific7PriorCsv}from './helpers/mothScientific7-successor.mjs';import{getPreviousInsectMetaSlug,getPreviousInsectRouteNames,getVerifiedFormerTaxonSearchAliases}from '../src/utils/insectScientificName.js';import{getInsectIdByPreviousRouteName}from '../src/utils/insectScientificName.js';import{slugifyScientificLabel}from '../src/utils/englishNaming.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...r})=>r);
test('seven primary original nomenclature corrections preserve every unrelated row and require all old route/search aliases',()=>{
 const raw=read('normalized_data/insects.csv');assert.equal(raw,read('public/insects.csv'));const live=rows(projectAWalkerButlerSc35PriorCsv(raw)),prior=rows(projectMothScientific7PriorCsv(raw));assert.equal(live.length,f.count);assert.equal(prior.length,f.count);const m=new Map(live.map(z=>[z.insect_id,z])),b=new Map(prior.map(z=>[z.insect_id,z]));const c=new Map(f.changes.map(z=>[z.id,z]));assert.deepEqual(live,prior.map(z=>c.get(z.insect_id)?.after||z));
 const h=rows(read('normalized_data/hostplants.csv')),n=rows(read('normalized_data/general_notes.csv'));
 for(const z of f.changes){
  assert.deepEqual(m.get(z.id),z.after);assert.deepEqual(b.get(z.id),z.before);assert.equal(z.before.japanese_name,z.after.japanese_name);assert.deepEqual(Object.keys(z.before).filter(k=>z.before[k]!==z.after[k]),z.changedFields);
  assert.equal(getPreviousInsectMetaSlug(z.id),z.route.metaSlug);assert.deepEqual(getPreviousInsectRouteNames(z.id),z.route.names);assert.deepEqual(getVerifiedFormerTaxonSearchAliases(z.id),z.route.names);for(const alias of z.route.names)assert.equal(getInsectIdByPreviousRouteName(alias),z.id);
  assert.equal(slugifyScientificLabel(z.after.scientific_name),z.route.newSlug);
  assert.deepEqual(h.filter(r=>r.insect_id===z.id),z.links?.hostplants||z.current_host_rows);
  assert.deepEqual(n.filter(r=>r.insect_id===z.id),z.links?.general_notes||z.current_note_rows);
  const parsed=parseCsv(raw),rr=toObjects(parsed).find(r=>r.insect_id===z.id);for(const [k,v] of Object.entries(z.after))assert.throws(()=>projectMothScientific7PriorCsv(applyEdits(raw,parsed.records,[{recordIndex:rr.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:v+'tamper'}])));
 }

 assert.equal(c.size,7);for(const z of f.changes){assert.equal(z.after.synonyms,z.before.synonyms);assert.equal(live.filter(r=>r.scientific_name===z.after.scientific_name).length,1);assert.equal(prior.filter(r=>r.scientific_name===z.before.scientific_name).length,1)}
});

test('the existing Diphtherocome autumnalis photo stays reachable after scientific name correction, without renaming image assets',()=>{
 const z=f.changes.find(x=>x.id==='species-5794'),base='Diphtherocome_autumnalis',imgExt=JSON.parse(read('public/image_extensions.json'));
 assert.equal(imgExt[base],'.jpg');assert.equal(getMappedScientificFilename(z.after.japanese_name),base);
 const before=buildInsectImageBaseCandidates({name:z.before.japanese_name,scientificName:z.before.scientific_name});
 const after=buildInsectImageBaseCandidates({name:z.after.japanese_name,scientificName:z.after.scientific_name},getMappedScientificFilename(z.after.japanese_name));
 const opt={imageExtensions:imgExt,includeUnresolved:false};
 assert.deepEqual(resolveImageBaseCandidates(before,opt),[base]);assert.deepEqual(resolveImageBaseCandidates(after,opt),[base]);
 for(const width of [320,640,1024])assert.ok(fs.statSync(new URL('../public/images/resized/insects/'+base+'.'+width+'.webp',import.meta.url)).size>0);
});
