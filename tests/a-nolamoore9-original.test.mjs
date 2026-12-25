import {projectButterflyJPRoutePrior} from './helpers/a-butterfly-jp-route-successor.mjs';
import {projectButterfly4PriorCsv} from './helpers/a-butterfly4-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';import {createHash} from 'node:crypto';
import {parseCsv,toObjects,applyEdits} from '../scripts/lib/csvQuality.mjs';
import {aNolaMoore9Fixture as f,projectANolaMoore9PriorCsv,projectANolaMoore9PriorRoutes} from './helpers/a-nolamoore9-successor.mjs';
import {getPreviousInsectMetaSlug,getPreviousInsectRouteNames,getVerifiedFormerTaxonSearchAliases,getInsectIdByPreviousRouteName} from '../src/utils/insectScientificName.js';
const read=p=>{const raw=fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');return p.endsWith('/insects.csv')?projectButterfly4PriorCsv(raw):raw},rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z),sha=x=>createHash('sha256').update(x).digest('hex');
test('nine original-genus parentheses corrections only, every other taxon and all linked records intact',()=>{
 const raw=read('normalized_data/insects.csv');assert.equal(raw,read('public/insects.csv'));const prior=rows(projectANolaMoore9PriorCsv(raw)),live=rows(raw);const changes=new Map(f.changes.map(z=>[z.id,z]));
 assert.equal(prior.length,f.count);assert.equal(live.length,f.count);assert.deepEqual(live,prior.map(x=>changes.get(x.insect_id)?.after||x));assert.equal(changes.size,9);
 const hosts=rows(read('normalized_data/hostplants.csv')),notes=rows(read('normalized_data/general_notes.csv')),parsed=parseCsv(raw),indexed=toObjects(parsed);
 for(const z of f.changes){assert.deepEqual(prior.find(x=>x.insect_id===z.id),z.before);assert.deepEqual(Object.keys(z.before).filter(k=>z.before[k]!==z.after[k]),['scientific_name']);assert.equal(live.filter(x=>x.scientific_name===z.after.scientific_name).length,1);assert.equal(live.filter(x=>x.japanese_name===z.after.japanese_name).length,1);assert.deepEqual(hosts.filter(x=>x.insect_id===z.id),z.hostplants);assert.deepEqual(notes.filter(x=>x.insect_id===z.id),z.general_notes);let rr=indexed.find(x=>x.insect_id===z.id);for(const [k,v] of Object.entries(z.after))assert.throws(()=>projectANolaMoore9PriorCsv(applyEdits(raw,parsed.records,[{recordIndex:rr.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:v+'tamper'}])))}
 assert.equal(f.changes.reduce((n,z)=>n+z.hostplants.length,0),20);assert.equal(f.changes.reduce((n,z)=>n+z.general_notes.length,0),11);for(const [p,h] of Object.entries(f.protected_sha256))assert.equal(sha(read(p)),h,p);
});
test('nine exact old formatted scientific labels and existing metadata routes preserved as technical compatibility, not new synonyms',()=>{
 const raw=projectButterflyJPRoutePrior(read('src/utils/insectScientificName.js'));assert.equal(sha(raw),f.route_after_sha256);assert.equal(sha(projectANolaMoore9PriorRoutes(raw)),f.route_before_sha256);
 for(const z of f.changes){assert.equal(getPreviousInsectMetaSlug(z.id),z.route.metaSlug);assert.deepEqual(getPreviousInsectRouteNames(z.id),z.route.names);assert.deepEqual(getVerifiedFormerTaxonSearchAliases(z.id),z.route.names);for(const n of z.route.names){assert.equal(getInsectIdByPreviousRouteName(n),z.id);assert(!z.after.synonyms.includes(n));}}
});
