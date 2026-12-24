import {projectH202TakizawaHostAdd1PriorBib} from './helpers/h202-takizawa-host-add1-successor.mjs';
import {projectHirano2014Leaf6PriorCsv} from './helpers/hirano2014-leaf6-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';import {h275TakeiHostAdd1Fixture as f,projectH275TakeiHostAdd1PriorCsv} from './helpers/h275-takei-host-add1-successor.mjs';import {getBibliographyEntry} from '../src/utils/bibliography.js';import {getCompactReferenceMeta,getSourceLink} from '../src/utils/sourceLinks.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z),sha=x=>createHash('sha256').update(x).digest('hex');
test('one independently verified Takei 1916 source host addition, exact historical H275 and H887 and source bibliography preserved',()=>{
 const raw=read('normalized_data/hostplants.csv');assert.equal(raw,read('public/hostplants.csv'));const prev=projectH275TakeiHostAdd1PriorCsv(raw),live=rows(projectHirano2014Leaf6PriorCsv(raw)),prior=rows(prev),[z]=f.additions,x=z.candidate;
 assert.equal(f.additions.length,1);assert.equal(prior.length,21998);assert.equal(live.length,21999);assert.deepEqual(live,[...prior,x]);
 assert.equal(x.insect_id,'species-H275');assert.equal(x.plant_name,'オトコヨウゾメ');assert.equal(x.plant_family,'ガマズミ科');assert.equal(x.observation_type,'文献');assert.equal(x.plant_part,'葉');assert.equal(x.life_stage,'幼虫・成虫');
 assert.equal(prior.filter(a=>a.insect_id===x.insect_id&&a.plant_name===x.plant_name).length,0);assert.equal(live.filter(a=>a.insect_id===x.insect_id&&a.plant_name===x.plant_name).length,1);assert.deepEqual(live.filter(a=>a.insect_id===x.insect_id),[...z.retainedSameTaxon,x]);assert.equal(live.filter(a=>a.insect_id==='species-H887').length,0);
 for(const target of f.protected_taxa){const x=rows(read('normalized_data/insects.csv')).find(z=>z.insect_id===target.insect_id);assert.deepEqual(x,target);}
 for(const target of f.protected_profiles){const x=rows(read('normalized_data/plant_profiles.csv')).find(z=>z.profile_id===target.profile_id);assert.deepEqual(x,target);}
 assert.throws(()=>projectH275TakeiHostAdd1PriorCsv(raw.replace(z.candidateRaw,'')));
 for(const k of Object.keys(x))assert.throws(()=>projectH275TakeiHostAdd1PriorCsv(raw.replace(z.candidateRaw,z.candidateRaw.replace(x[k],x[k]+'X'))));
 assert.deepEqual(getBibliographyEntry(f.bibliography.key),f.bibliography);
 const source=getCompactReferenceMeta(x.reference);assert.equal(source.location,'pp. 255-256');assert.equal(source.link,f.bibliography.pageLinks['pp. 255-256']);assert.equal(source.publication,'昆蟲世界 20(226)');assert.equal(getSourceLink(f.bibliography.key+' p. 256'),f.bibliography.pageLinks['p. 256']);
 const bib=projectH202TakizawaHostAdd1PriorBib(read('src/utils/bibliographySupplement.js'));assert.equal(sha(bib),f.bib_after_sha256);const insert=JSON.stringify(f.bibliography,null,2).split('\n').map(l=>'  '+l).join('\n')+',\n';assert.equal(bib.split(insert).length,2);assert.equal(sha(bib.replace(insert,'')),f.bib_before_sha256);
});
