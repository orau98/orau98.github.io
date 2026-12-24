import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';import {restorePriorOriginalValues,applyOriginalSuccessors} from '../scripts/lib/plantOriginalSuccessors20261223.mjs';import {projectDiagnosticToPriorCsv} from './helpers/plantNonblank97History.mjs';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');const f=read('../data/source_audits/plant-profile-diagnostic-one-2026-12-24.json'),{changes:[c]}=JSON.parse(f);
test('original qualifier usually absent is retained for distinction of dwarf box from Japanese box',()=>{
 assert.equal(createHash('sha256').update(f).digest('hex'),'c455703c589571f025924c0d3d15d83591854467f8b3c3c1f6d29cf90d089463');
 const raw=read('../normalized_data/plant_profiles.csv');const all=toObjects(parseCsv(raw)).map(({__recordIndex,...r})=>r);
 assert.equal(all.length,4884);assert.equal(Object.keys(c.before).length,18);assert.deepEqual(all.find(r=>r.profile_id===c.id),c.after);
 assert.deepEqual({...c.before,distinguishing_features:c.before.distinguishing_features.replace('幹の下方から不定根を出さない。','幹の下方から不定根を出すことはふつうない。')},c.after);
 const prior=restorePriorOriginalValues(all);applyOriginalSuccessors(prior);assert.deepEqual(prior,all);
 assert.deepEqual(restorePriorOriginalValues([c.after]),[c.before]);for(const[k,v]of Object.entries(c.after).filter(([k])=>k!=='profile_id'))assert.throws(()=>restorePriorOriginalValues([{...c.after,[k]:v+'tamper'}]));
 const predecessor=projectDiagnosticToPriorCsv(raw);assert.throws(()=>projectDiagnosticToPriorCsv(predecessor));assert.notEqual(raw,predecessor);
});
