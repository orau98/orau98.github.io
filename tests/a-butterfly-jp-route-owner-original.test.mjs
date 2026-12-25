import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {butterflyJPRouteFixture as f,projectButterflyJPRoutePrior} from './helpers/a-butterfly-jp-route-successor.mjs';
import {getReservedInsectRouteOwner,getPreviousInsectRouteNames,getVerifiedFormerTaxonSearchAliases} from '../src/utils/insectScientificName.js';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';import {findInsectByRouteName} from '../src/utils/insectSlug.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z),sha=x=>createHash('sha256').update(x).digest('hex');
test('one exact shared Japanese route owner correction, not synonym or taxon merge; five pairs and all raw bytes protected',()=>{
 const raw=read('src/utils/insectScientificName.js');assert.equal(sha(raw),f.route_after_sha256);assert.equal(sha(projectButterflyJPRoutePrior(raw)),f.route_before_sha256);assert.throws(()=>projectButterflyJPRoutePrior(raw.replace('species-20434','species-20430')));
 for(const[p,h]of Object.entries(f.protected_sha256))assert.equal(sha(read(p)),h,p);
 const insects=rows(read('normalized_data/insects.csv')),hosts=rows(read('normalized_data/hostplants.csv')),notes=rows(read('normalized_data/general_notes.csv'));
 assert.equal(insects.length,10086);assert.equal(new Set(insects.map(z=>z.insect_id)).size,10086);
 for(const z of f.pairs){const ids=[z.correct_owner,z.other];assert.deepEqual(ids.map(id=>insects.find(x=>x.insect_id===id)),z.insects);assert.deepEqual(hosts.filter(x=>ids.includes(x.insect_id)),z.hostplants);assert.deepEqual(notes.filter(x=>ids.includes(x.insect_id)),z.general_notes);}
 assert.deepEqual(f.pairs.at(-1).hostplants.map(z=>z.insect_id),Array(6).fill('species-20434'));assert.deepEqual(f.pairs.at(-1).general_notes.map(z=>z.insect_id),['species-20434']);
});
test('reserve only shared butterfly Japanese name and preserve existing moth reservation; IDs, aliases, and other shared routes remain distinct',()=>{
 const key='ミヤマチャバネセセリ';assert.equal(getReservedInsectRouteOwner('butterfly',key),'species-20434');assert.equal(getReservedInsectRouteOwner(undefined,key),'species-20434');
 for(const type of ['moth','beetle','aphid','longhornbeetle','leafbeetle','barkbeetle'])assert.equal(getReservedInsectRouteOwner(type,key),'');
 assert.equal(getReservedInsectRouteOwner('butterfly',key+'別名'),'');assert.equal(getReservedInsectRouteOwner('moth','キイロフチグロノメイガ'),'species-3142');assert.equal(getReservedInsectRouteOwner('butterfly','キイロフチグロノメイガ'),'');
 const data=convertNormalizedDataToStandardFormat(rows(read('normalized_data/insects.csv')),rows(read('normalized_data/hostplants.csv')),rows(read('normalized_data/general_notes.csv'))).butterflies;
 for(const z of f.pairs){assert.equal(findInsectByRouteName(data,z.japanese_name,'butterfly')?.id,z.correct_owner);for(const id of [z.correct_owner,z.other])assert(data.find(x=>x.id===id));if(z.japanese_name!==key)assert.equal(getReservedInsectRouteOwner('butterfly',z.japanese_name),'');}
 for(const id of ['species-20430','species-20434']){assert.deepEqual(getPreviousInsectRouteNames(id),[]);assert.deepEqual(getVerifiedFormerTaxonSearchAliases(id),[]);}
});
