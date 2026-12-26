import {projectI4PriorTechnical} from '../scripts/lib/i4History.mjs';
import {projectLater40PriorRoute} from './helpers/twenty-third-route-history-successor.mjs';
import {projectSeventhHistoricRead} from './helpers/seventh-six-source-successor.mjs';
import {projectTenPriorRaw,projectTenPriorBib} from './helpers/ten-hosts-primary-successor.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getPreviousInsectMetaSlug,getPreviousInsectRouteNames,splitInsectScientificName} from '../src/utils/insectScientificName.js';
import {findInsectByRouteName,buildInsectPath} from '../src/utils/insectSlug.js';
import {slugifyScientificLabel} from '../src/utils/englishNaming.js';
import {elevenMothNomenclature as f,projectElevenMothNomenclaturePriorCsv,projectElevenRouteHistoryPrior} from './helpers/eleven-moth-nomenclature-successor.mjs';
const read=p=>{const raw=projectSeventhHistoricRead(p,projectI4PriorTechnical(p,fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),{strict:p==='scripts/lib/previousInsectMetaSlugs.json'}));
 if(['normalized_data/hostplants.csv','public/hostplants.csv'].includes(p))return projectTenPriorRaw(raw);
 if(p==='src/utils/bibliographySupplement.js')return projectTenPriorBib(raw);
 return projectLater40PriorRoute(p,raw);
};
const sha=x=>createHash('sha256').update(x).digest('hex');
const rows=raw=>toObjects(parseCsv(raw)).map(({__recordIndex,...r})=>r);
test('eleven exact source-backed names preserve all other raw rows and protected data',()=>{
 const raw=read('normalized_data/insects.csv');
 assert.equal(raw,read('public/insects.csv'));assert.equal(sha(raw),f.after_sha256);
 const before=projectElevenMothNomenclaturePriorCsv(raw);assert.equal(sha(before),f.before_sha256);
 const current=rows(raw),previous=rows(before);assert.equal(current.length,10085);assert.equal(previous.length,current.length);
 const changed=current.filter((r,i)=>JSON.stringify(r)!==JSON.stringify(previous[i]));
 assert.deepEqual(changed.map(r=>r.insect_id),f.changes.map(z=>z.id));
 for(const z of f.changes){
  const i=current.findIndex(r=>r.insect_id===z.id);
  assert.deepEqual(current[i],z.after);assert.deepEqual(previous[i],z.before);
  assert.equal(z.evidence.direct_independent,true);
  assert.equal(z.before.japanese_name,z.after.japanese_name);
  assert.throws(()=>projectElevenMothNomenclaturePriorCsv(raw.replace(z.afterRaw,z.beforeRaw)));
 }
 for(const [p,h] of Object.entries(f.protected_sha256))assert.equal(sha(read(p)),h,p);
 const synonyms=new Map([
  ['species-0914',['Depressaria bicinctella']],
  ['species-1500',['Hyponomeuta usuguronis']],
  ['species-1874',['Bactra leonina']],
  ['species-3449',['Callidrepana yakushimalis']],
  ['species-4325',['Eupithecia viidaleppi','Eupithecia catosophia']],
 ]);
 for(const [id,names] of synonyms)for(const name of names){
  const owners=current.filter(r=>[r.scientific_name,r.synonyms,r.alternative_name,r.other_names].some(v=>v.toLowerCase().includes(name.toLowerCase())));
  assert.deepEqual(owners.map(x=>x.insect_id),[id],name);
 }
});
test('old and new routes retain exact existing ID and English legacy slug',()=>{
 const insects=rows(read('normalized_data/insects.csv')).map(r=>({id:r.insect_id,name:r.japanese_name||r.scientific_name,routeName:r.japanese_name||r.scientific_name,scientificName:r.scientific_name,type:'moth'}));
 const pinRaw=read('scripts/lib/previousInsectMetaSlugs.json');assert.equal(sha(pinRaw),f.meta_pin_sha256.after);const pins=JSON.parse(pinRaw);
 for(const z of f.changes){
  const insect=insects.find(r=>r.id===z.id);
  assert.equal(buildInsectPath(insect,'ja'),'/moth/'+encodeURIComponent(z.after.japanese_name)+'/');
  assert.equal(buildInsectPath(insect,'en'),'/en/moth/'+encodeURIComponent(z.after.japanese_name)+'/');
  if(z.route.metaSlug){
   assert.deepEqual(getPreviousInsectRouteNames(z.id),z.route.names);
   assert.equal(getPreviousInsectMetaSlug(z.id),z.route.metaSlug);
   assert.equal(pins[z.id],z.route.metaSlug);
   assert.equal(slugifyScientificLabel(z.before.scientific_name),z.route.metaSlug);
   for(const name of [z.before.scientific_name,z.after.scientific_name,splitInsectScientificName(z.before.scientific_name).name,splitInsectScientificName(z.after.scientific_name).name])assert.equal(findInsectByRouteName(insects,name,'moth')?.id,z.id,name);
  }else assert.equal(z.before.scientific_name,z.after.scientific_name);
 }
});

test('technical route history reverse projection is exact and rejects unrelated edits',()=>{
 const path='src/utils/insectScientificName.js',raw=read(path),spec=f.route_history[path];
 assert.equal(sha(raw),spec.after_sha256);
 assert.equal(sha(projectElevenRouteHistoryPrior(path,raw)),spec.before_sha256);
 assert.throws(()=>projectElevenRouteHistoryPrior(path,raw.replace(spec.added_raw,'')));
 assert.throws(()=>projectElevenRouteHistoryPrior(path,raw+'\n'));
});
