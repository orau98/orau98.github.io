import {projectH204TakizawaReidentification1PriorCsv,projectH204TakizawaReidentification1PriorBib} from './helpers/h204-takizawa-reidentification1-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';import {h202TakizawaHostAdd1Fixture as f,projectH202TakizawaHostAdd1PriorCsvHistorical,projectH202TakizawaHostAdd1PriorBibHistorical} from './helpers/h202-takizawa-host-add1-successor.mjs';import {getBibliographyEntry} from '../src/utils/bibliography.js';import {getCompactReferenceMeta,getSourceLink} from '../src/utils/sourceLinks.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z),sha=x=>createHash('sha256').update(x).digest('hex');
test('one independently verified Takizawa 2005 new source adult feeding association; species and plant prior zero associations, no organ inference',()=>{
 const current=read('normalized_data/hostplants.csv');assert.equal(current,read('public/hostplants.csv'));const raw=projectH204TakizawaReidentification1PriorCsv(current);const prev=projectH202TakizawaHostAdd1PriorCsvHistorical(raw),live=rows(raw),prior=rows(prev),[z]=f.additions,x=z.candidate;
 assert.equal(f.additions.length,1);assert.equal(prior.length,21998);assert.equal(live.length,21999);assert.deepEqual(live,[...prior,x]);
 assert.equal(x.insect_id,'species-H202');assert.equal(x.plant_name,'ミツバコンロンソウ');assert.equal(x.plant_family,'アブラナ科');assert.equal(x.observation_type,'野外（国内）');assert.equal(x.plant_part,'');assert.equal(x.life_stage,'成虫');
 assert.equal(prior.filter(a=>a.insect_id===x.insect_id||a.plant_name===x.plant_name).length,0);assert.equal(live.filter(a=>a.insect_id===x.insect_id||a.plant_name===x.plant_name).length,1);
 for(const target of f.protected_taxa)assert.deepEqual(rows(read('normalized_data/insects.csv')).find(z=>z.insect_id===target.insect_id),target);
 for(const target of f.protected_profiles)assert.deepEqual(rows(read('normalized_data/plant_profiles.csv')).find(z=>z.profile_id===target.profile_id),target);
 assert.throws(()=>projectH202TakizawaHostAdd1PriorCsvHistorical(raw.replace(z.candidateRaw,'')));
 for(const k of Object.keys(x)){const altered={...x,[k]:x[k]+'X'};assert.throws(()=>projectH202TakizawaHostAdd1PriorCsvHistorical(raw.replace(z.candidateRaw,Object.values(altered).join(',')+'\r\n')));}
 assert.deepEqual(getBibliographyEntry(f.bibliography.key),f.bibliography);
 const source=getCompactReferenceMeta(x.reference);assert.equal(source.location,'p. 182');assert.equal(source.link,f.bibliography.pageLinks['p. 182']);assert.equal(getSourceLink(f.bibliography.key+' p. 182'),f.bibliography.pageLinks['p. 182']);
 const bib=projectH204TakizawaReidentification1PriorBib(read('src/utils/bibliographySupplement.js'));assert.equal(sha(bib),f.bib_after_sha256);const priorBib=projectH202TakizawaHostAdd1PriorBibHistorical(bib);assert.equal(sha(priorBib),f.bib_before_sha256);assert.throws(()=>projectH202TakizawaHostAdd1PriorBibHistorical(priorBib));
});
