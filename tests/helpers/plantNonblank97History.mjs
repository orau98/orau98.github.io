import { specimenReview } from '../../scripts/lib/plantOriginalSuccessors20261223.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects,applyEdits} from '../../scripts/lib/csvQuality.mjs';
const bytes=fs.readFileSync(new URL('../../data/source_audits/plant-profile-nonblank97-2026-12-24.json',import.meta.url));
assert.equal(createHash('sha256').update(bytes).digest('hex'),'8fcbed17b96746c03109f0cd5fd72a06cdedd952f89434b070e7ddf874d7bc42');
const fixture=JSON.parse(bytes);
const diagnosticBytes=fs.readFileSync(new URL('../../data/source_audits/plant-profile-diagnostic-one-2026-12-24.json',import.meta.url));
assert.equal(createHash('sha256').update(diagnosticBytes).digest('hex'),'c455703c589571f025924c0d3d15d83591854467f8b3c3c1f6d29cf90d089463');
const [diagnostic]=JSON.parse(diagnosticBytes).changes;
const habitat55Bytes=fs.readFileSync(new URL('../../data/source_audits/plant-profile-habitat55-2026-12-24.json',import.meta.url));
assert.equal(createHash('sha256').update(habitat55Bytes).digest('hex'),'f8e7bd9b162ddad2c3d63fe9d1f20e04234326fee8bf387f089368ec6df1fd85');
const habitat55=JSON.parse(habitat55Bytes);
const spelling2355Bytes=fs.readFileSync(new URL('../../data/source_audits/plant-profile-spelling2355-2026-12-24.json',import.meta.url));
assert.equal(createHash('sha256').update(spelling2355Bytes).digest('hex'),'ecd86b8a70802f67da64a6f37621fb9001789c6448f911733711056b98ad88bd');
const [spelling2355]=JSON.parse(spelling2355Bytes).changes;
const rankZero5Bytes=fs.readFileSync(new URL('../../data/source_audits/plant-profile-rank-zero5-2026-12-25.json',import.meta.url));
assert.equal(createHash('sha256').update(rankZero5Bytes).digest('hex'),'035d89e13f8436b43be18f107202a4a48d9b314c49978a3c681161ca55dbf4e1');
const rankZero5=JSON.parse(rankZero5Bytes);
export function projectSpecimenToPriorCsv(raw) {
 const { id, before, after, prior_sha256, after_sha256 } = specimenReview;
 assert.equal(createHash('sha256').update(raw).digest('hex'), after_sha256);
 const parsed = parseCsv(raw);
 const { __recordIndex, ...row } = toObjects(parsed).find(r => r.profile_id === id);
 assert.deepEqual(row, after);
 assert.deepEqual(after, { ...before, distribution: '熊本県五家荘で1957年に採集された標本に基づく記録' });
 const prior = applyEdits(raw, parsed.records, [
   { recordIndex: __recordIndex, fieldIndex: parsed.header.indexOf('distribution'), newValue: before.distribution },
 ]);
 assert.equal(createHash('sha256').update(prior).digest('hex'), prior_sha256);
 return prior;
}
// Unrelated audit snapshots use the exact pre-specimen bytes. Keep the caller's input type.
export function projectPlantSpecimenRead(path, input) {
 if (path !== 'normalized_data/plant_profiles.csv') return input;
 const prior = projectSpecimenToPriorCsv(input.toString('utf8'));
 return Buffer.isBuffer(input) ? Buffer.from(prior) : prior;
}
export function projectRankZero5ToPriorCsv(raw) {
 raw = projectSpecimenToPriorCsv(raw);
 assert.equal(createHash('sha256').update(raw).digest('hex'),rankZero5.after_plant_sha256);
 const parsed=parseCsv(raw),by=new Map(toObjects(parsed).map(({__recordIndex,...row})=>[row.profile_id,{row,index:__recordIndex}]));
 assert.equal(by.size,4884);assert.equal(rankZero5.changes.length,5);
 const edits=rankZero5.changes.map(c=>{const x=by.get(c.id);assert.deepEqual(x.row,c.after);return {recordIndex:x.index,fieldIndex:parsed.header.indexOf('scientific_name'),newValue:c.before.scientific_name};});
 const prior=applyEdits(raw,parsed.records,edits);assert.equal(createHash('sha256').update(prior).digest('hex'),rankZero5.preceding_plant_sha256);return prior;
}
export function projectSpelling2355ToPriorCsv(raw) {
 raw=projectRankZero5ToPriorCsv(raw);
 const parsed=parseCsv(raw),matches=toObjects(parsed).filter(row=>row.profile_id===spelling2355.id);
 assert.equal(matches.length,1);const {__recordIndex,...row}=matches[0];assert.deepEqual(row,spelling2355.after);
 const edits=['scientific_name','genus_scientific'].map(field=>({recordIndex:__recordIndex,fieldIndex:parsed.header.indexOf(field),newValue:spelling2355.before[field]}));
 return applyEdits(raw,parsed.records,edits);
}
export function projectHabitat55ToPriorCsv(raw) {
 raw=projectSpelling2355ToPriorCsv(raw);
 const parsed=parseCsv(raw),by=new Map(toObjects(parsed).map(({__recordIndex,...row})=>[row.profile_id,{row,index:__recordIndex}]));
 assert.equal(by.size,4884);assert.equal(habitat55.changes.length,55);
 const edits=[];
 for(const c of habitat55.changes) {
  const entry=by.get(c.id);assert.deepEqual(entry.row,c.after,c.id);
  edits.push({recordIndex:entry.index,fieldIndex:parsed.header.indexOf('habitat'),newValue:c.before.habitat});
 }
 return applyEdits(raw,parsed.records,edits);
}
export function projectDiagnosticToPriorCsv(raw) {
 raw=projectHabitat55ToPriorCsv(raw);
 const parsed=parseCsv(raw);const entry=toObjects(parsed).find(row=>row.profile_id===diagnostic.id);
 const {__recordIndex,...row}=entry;assert.deepEqual(row,diagnostic.after);
 return applyEdits(raw,parsed.records,[{recordIndex:__recordIndex,fieldIndex:parsed.header.indexOf('distinguishing_features'),newValue:diagnostic.before.distinguishing_features}]);
}
export function projectNonblank97ToPriorCsv(raw) {
 raw=projectDiagnosticToPriorCsv(raw);
 const parsed=parseCsv(raw),by=new Map(toObjects(parsed).map(({__recordIndex,...row})=>[row.profile_id,{row,index:__recordIndex}]));
 const edits=[];
 assert.equal(by.size,4884);
 assert.equal(fixture.changes.length,97);
 for(const c of fixture.changes){
  const entry=by.get(c.id);
  assert.deepEqual(entry.row,c.after,c.id);
  for(const field of Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]))edits.push({recordIndex:entry.index,fieldIndex:parsed.header.indexOf(field),newValue:c.before[field]});
 }
 return applyEdits(raw,parsed.records,edits);
}
