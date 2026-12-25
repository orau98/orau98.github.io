import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';import {createHash} from 'node:crypto';
import {parseCsv,toObjects,applyEdits} from '../scripts/lib/csvQuality.mjs';
import {aStathmopoda0993Fixture as f,projectAStath0993PriorCsv} from './helpers/a-stath0993-successor.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z),sha=x=>createHash('sha256').update(x).digest('hex');
test('single source-verified formal junior synonym, exact accepted taxon and full prior data retained',()=>{
 const raw=read('normalized_data/insects.csv');assert.equal(raw,read('public/insects.csv'));
 const prior=rows(projectAStath0993PriorCsv(raw)),live=rows(raw);assert.equal(prior.length,10079);assert.equal(live.length,10079);
 assert.deepEqual(live,prior.map(x=>x.insect_id===f.id?f.after:x));assert.deepEqual(prior.find(x=>x.insect_id===f.id),f.before);
 assert.deepEqual(Object.keys(f.before).filter(k=>f.before[k]!==f.after[k]),['synonyms']);
 assert.equal(live.filter(x=>Object.values(x).some(v=>v.includes('pullicuneata'))).length,1);assert.equal(f.after.synonyms,'Stathmopoda pullicuneata Terada, 2014');assert.equal(live.filter(x=>x.scientific_name===f.before.scientific_name).length,1);assert.equal(live.filter(x=>x.japanese_name===f.before.japanese_name).length,1);
 for(const [p,h] of Object.entries(f.protected_sha256))assert.equal(sha(read(p)),h,p);
 assert.deepEqual(rows(read('normalized_data/hostplants.csv')).filter(x=>x.insect_id===f.id),f.hostplants);assert.deepEqual(rows(read('normalized_data/general_notes.csv')).filter(x=>x.insect_id===f.id),f.general_notes);
 const parsed=parseCsv(raw),r=toObjects(parsed).find(x=>x.insect_id===f.id);for(const [k,v] of Object.entries(f.after))assert.throws(()=>projectAStath0993PriorCsv(applyEdits(raw,parsed.records,[{recordIndex:r.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:v+'tamper'}])));
});
