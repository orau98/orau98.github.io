import {projectARisoba4977ProtectedCsv} from './helpers/a-risoba4977-successor.mjs';
import {projectTeradaFigPriorHostCsv} from './helpers/terada-2015-fig-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects,applyEdits} from '../scripts/lib/csvQuality.mjs';
import {manoTeradaFixture as f,projectManoTeradaPriorHostCsv,projectManoTeradaPriorNoteCsv,projectManoTeradaPriorBib} from './helpers/mano-terada2013-successor.mjs';
import {buildHostPlantDataset} from '../scripts/lib/dataLiteBuilders.mjs';
import {additionalBibliography} from '../src/utils/bibliographySupplement.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z),sha=x=>createHash('sha256').update(x).digest('hex');
test('only three independently verified direct leaf-feeding records and one nonfeeding gall note added; no prior raw change',()=>{
 for(const [kind,path,project] of [['host','hostplants.csv',projectManoTeradaPriorHostCsv],['note','general_notes.csv',projectManoTeradaPriorNoteCsv]]){
  const current=read('normalized_data/'+path);assert.equal(current,read('public/'+path));const raw=kind==='host'?projectTeradaFigPriorHostCsv(current):current;const prior=rows(project(raw)),live=rows(raw);assert.deepEqual(live,[...prior,...f[kind].additions.map(z=>z.after)]);
  assert.equal(prior.length,f[kind].before_count);assert.equal(live.length,f[kind].after_count);
  assert.ok(prior.every(z=>!f.insects.some(i=>i.insect_id===z.insect_id)));
  for(const e of f[kind].additions){assert.throws(()=>project(raw.replace(e.afterRaw,'')));const parsed=parseCsv(raw),r=toObjects(parsed).find(z=>z.record_id===e.after.record_id);for(const [k,v] of Object.entries(e.after))assert.throws(()=>project(applyEdits(raw,parsed.records,[{recordIndex:r.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:v+'tamper'}])));}
 }
 for(const [p,h] of Object.entries(f.protected_sha256))assert.equal(sha(projectARisoba4977ProtectedCsv(p,read(p))),h,p);
 assert.deepEqual(rows(read('normalized_data/insects.csv')).filter(z=>f.insects.some(i=>i.insect_id===z.insect_id)),f.insects);
 assert.equal(f.host.additions.length,3);assert.equal(f.note.additions.length,1);
 assert.ok(f.host.additions.every(z=>z.after.insect_id==='species-2557'&&z.after.life_stage==='幼虫'&&z.after.plant_part==='葉'&&z.after.observation_type==='野外（国内）'));
 assert.equal(f.note.additions[0].after.insect_id,'species-1007');assert.match(f.note.additions[0].after.content,/具体的な摂食物は明示されていない/);
});
test('all three source plant names resolve independently, no cross-transfer, exact bibliography page locators',()=>{
 const profiles=rows(read('normalized_data/plant_profiles.csv'));assert.deepEqual(profiles.filter(p=>f.plant_profiles.some(r=>r.profile_id===p.profile_id)),f.plant_profiles);
 const d=buildHostPlantDataset([{name:'species-2557',hostPlantsDetailed:f.host.additions.map(({after:r})=>({name:r.plant_name,family:r.plant_family,observationType:r.observation_type,plantPart:r.plant_part,lifeStage:r.life_stage,reference:r.reference,notes:r.notes}))}],JSON.parse(read('normalized_data/ylist-lite.json')),profiles);
 assert.deepEqual(d.hostPlantsMap,{'ネコノシタ':['species-2557'],'オオハマグルマ':['species-2557'],'キダチハマグルマ':['species-2557']});
 for(const [n,sc] of [['ネコノシタ','Wollastonia dentata'],['オオハマグルマ','Melanthera robusta'],['キダチハマグルマ','Wollastonia biflora']]){assert.equal(d.plantDetails[n].scientificName,sc);assert.equal(d.aliasToCanonical[n],n);}
 assert.equal(sha(projectManoTeradaPriorBib(read('src/utils/bibliographySupplement.js'))),f.bibliography.before_sha256);assert.throws(()=>projectManoTeradaPriorBib(read('src/utils/bibliographySupplement.js').replace('10.18984/lepid.64.1_36','tamper')));
 for(const [key,doi] of [['terada-2013-albiornata','10.18984/lepid.64.4_140'],['mano-yoshiyasu-2013-hellinsia','10.18984/lepid.64.1_36']]){const b=additionalBibliography.filter(z=>z.key===key);assert.equal(b.length,1);assert.equal(b[0].doi,doi);assert.ok(Object.values(b[0].pageLinks).every(v=>v.startsWith('https://www.jstage.jst.go.jp/')));}
});
