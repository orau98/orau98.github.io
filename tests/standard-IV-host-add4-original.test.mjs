import {projectStdIICaptive8PriorCsv} from './helpers/stdII-captive8-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';import {stdIVHostAdd4Fixture as f,projectStdIVHostAdd4PriorCsv} from './helpers/stdIV-host-add4-successor.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z);
test('four exact source-image host records newly retained; historical 445 original rows and all other raw records preserved',()=>{
 const raw=read('normalized_data/hostplants.csv');assert.equal(raw,read('public/hostplants.csv'));const prev=projectStdIVHostAdd4PriorCsv(raw),live=rows(projectStdIICaptive8PriorCsv(raw)),prior=rows(prev),additions=f.additions.map(z=>z.candidate);
 assert.equal(additions.length,4);assert.equal(prior.length,21994);assert.equal(live.length,21998);assert.deepEqual(live,[...prior,...additions]);
 const oldIV=prior.filter(x=>x.reference==='日本産蛾類標準図鑑4'),newIV=live.filter(x=>x.reference==='日本産蛾類標準図鑑4');assert.equal(oldIV.length,445);assert.equal(newIV.length,449);assert.deepEqual(newIV,[...oldIV,...additions]);
 for(const z of f.additions){const x=z.candidate;assert.equal(prior.filter(a=>a.insect_id===x.insect_id&&a.plant_name===x.plant_name).length,0);assert.equal(live.filter(a=>a.insect_id===x.insect_id&&a.plant_name===x.plant_name).length,1);assert.equal(x.observation_type,'文献');assert.equal(x.plant_part,'葉');assert.equal(x.life_stage,'幼虫');assert.throws(()=>projectStdIVHostAdd4PriorCsv(raw.replace(z.candidateRaw,'')));for(const k of Object.keys(x))assert.throws(()=>projectStdIVHostAdd4PriorCsv(raw.replace(z.candidateRaw,z.candidateRaw.replace(x[k],x[k]+'X'))));}
 assert.deepEqual(additions.map(x=>[x.insect_id,x.plant_name]),[['species-0468','ネジキ'],['species-0539','ワタゲカマツカ'],['species-0551','ダケカンバ'],['species-0568','サクラツツジ']]);
});
