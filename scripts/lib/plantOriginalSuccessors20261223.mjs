// Original-image reviewed successors; old sealed ledger remains unchanged.
import fs from 'node:fs';
import crypto from 'node:crypto';

const ledgerFile = new URL('../../data/source_audits/plant-profile-original-rock-distribution-2026-12-23.json', import.meta.url);
const ledgerBytes = fs.readFileSync(ledgerFile);
if (crypto.createHash('sha256').update(ledgerBytes).digest('hex') !== 'bbe1bb095a5680721f29f891ffd751b6b9d40ab01d08b6044907bcb56ccd1b3a') throw new Error('Original-image plant successor ledger SHA-256 mismatch');
const laterBytes=fs.readFileSync(new URL('../../data/source_audits/continuing-original-plant_profiles-2026-12-23.json',import.meta.url));
if (crypto.createHash('sha256').update(laterBytes).digest('hex') !== '37dd42e8bcdc6b7cafc0c45946439f0f8f3ab25953ebff6579f81111c41ceecc') throw new Error('Continuing plant ledger SHA-256 mismatch');
const nextBytes=fs.readFileSync(new URL('../../data/source_audits/next-original-plant_profiles-2026-12-23.json',import.meta.url));
if (crypto.createHash('sha256').update(nextBytes).digest('hex') !== '3ebc169ee4c2a9ed37545c2eddaff8e9d638c54538c8cc46011bc06017dd8f79') throw new Error('Next plant ledger SHA-256 mismatch');
const habitatBytes=fs.readFileSync(new URL('../../data/source_audits/plant-profile-habitat-two-2026-12-23.json',import.meta.url));
if (crypto.createHash('sha256').update(habitatBytes).digest('hex') !== 'b4c295719bc8f165313ba051356945d023b8bdf5a2f4142e0cdb9f1587c5a046') throw new Error('Habitat two successor ledger SHA-256 mismatch');
const rankBytes=fs.readFileSync(new URL('../../data/source_audits/plant-profile-name-ranks-five-2026-12-23.json',import.meta.url));
if (crypto.createHash('sha256').update(rankBytes).digest('hex') !== '79cadda69beddbe3d8fa64b917c785bbf705f778d6d864a8edcd1ad83fff6d9f') throw new Error('Plant original rank successor ledger SHA-256 mismatch');
const blankBytes=fs.readFileSync(new URL('../../data/source_audits/plant-blank-identity52-original-2026-12-23.json',import.meta.url));
if (crypto.createHash('sha256').update(blankBytes).digest('hex') !== 'c9cc8e54709dd1bdb088d5d07e1f38a994e49bc9aa1de04fdf903b5088e973f7') throw new Error('Plant original blank identity ledger SHA-256 mismatch');
const boundaryBytes=fs.readFileSync(new URL('../../data/source_audits/plant-profile-boundary-three-2026-12-24.json',import.meta.url));
if (crypto.createHash('sha256').update(boundaryBytes).digest('hex')!=='6ac880a86ec2988eaea986edcf249a40d31fdb19cfb3479840d5c3d57a69d9a7') throw new Error('Plant boundary successor ledger SHA-256 mismatch');
const boundaryEntries=JSON.parse(boundaryBytes).changes;
const strictBoundaryIds=new Set(boundaryEntries.map(c=>c.id));
const blank40Bytes=fs.readFileSync(new URL('../../data/source_audits/plant-profile-blank40-2026-12-24.json',import.meta.url));
if (crypto.createHash('sha256').update(blank40Bytes).digest('hex')!=='f33800ce67908d980191eecc754ba139fa3d6b4bcf2e8c12a50d481b1e398dba') throw new Error('Plant blank40 successor ledger SHA-256 mismatch');
const blank40Entries=JSON.parse(blank40Bytes).changes;
const strictBlank40Ids=new Set(blank40Entries.map(c=>c.id));
const blank60Bytes=fs.readFileSync(new URL('../../data/source_audits/plant-profile-blank60-2026-12-24.json',import.meta.url));
if (crypto.createHash('sha256').update(blank60Bytes).digest('hex')!=='3b2fdb3e43a47d13adfd021ffc62a22824336fef3041ee36d709689c9bc15d84') throw new Error('Plant blank60 successor ledger SHA-256 mismatch');
const blank60Entries=JSON.parse(blank60Bytes).changes;
const strictBlank60Ids=new Set(blank60Entries.map(c=>c.id));
const nonblank97Bytes=fs.readFileSync(new URL('../../data/source_audits/plant-profile-nonblank97-2026-12-24.json',import.meta.url));
if (crypto.createHash('sha256').update(nonblank97Bytes).digest('hex')!=='8fcbed17b96746c03109f0cd5fd72a06cdedd952f89434b070e7ddf874d7bc42') throw new Error('Plant nonblank97 successor ledger SHA-256 mismatch');
const nonblank97Entries=JSON.parse(nonblank97Bytes).changes;
const strictBlank97Ids=new Set(nonblank97Entries.map(c=>c.id));
const diagnosticBytes=fs.readFileSync(new URL('../../data/source_audits/plant-profile-diagnostic-one-2026-12-24.json',import.meta.url));
if (crypto.createHash('sha256').update(diagnosticBytes).digest('hex')!=='c455703c589571f025924c0d3d15d83591854467f8b3c3c1f6d29cf90d089463') throw new Error('Plant diagnostic successor ledger SHA-256 mismatch');
const diagnosticEntries=JSON.parse(diagnosticBytes).changes;
const strictDiagnosticIds=new Set(diagnosticEntries.map(c=>c.id));
const habitat55Bytes=fs.readFileSync(new URL('../../data/source_audits/plant-profile-habitat55-2026-12-24.json',import.meta.url));
if (crypto.createHash('sha256').update(habitat55Bytes).digest('hex')!=='f8e7bd9b162ddad2c3d63fe9d1f20e04234326fee8bf387f089368ec6df1fd85') throw new Error('Plant habitat55 successor ledger SHA-256 mismatch');
const habitat55Entries=JSON.parse(habitat55Bytes).changes;
const habitat55ById=new Map(habitat55Entries.map(c=>[c.id,c]));
const spelling2355Bytes=fs.readFileSync(new URL('../../data/source_audits/plant-profile-spelling2355-2026-12-24.json',import.meta.url));
if (crypto.createHash('sha256').update(spelling2355Bytes).digest('hex')!=='ecd86b8a70802f67da64a6f37621fb9001789c6448f911733711056b98ad88bd') throw new Error('Plant spelling2355 successor ledger SHA-256 mismatch');
const spelling2355Entries=JSON.parse(spelling2355Bytes).changes;
const strictSpelling2355Ids=new Set(spelling2355Entries.map(c=>c.id));
const rankZeroFiveBytes=fs.readFileSync(new URL('../../data/source_audits/plant-profile-rank-zero5-2026-12-25.json',import.meta.url));
if (crypto.createHash('sha256').update(rankZeroFiveBytes).digest('hex')!=='035d89e13f8436b43be18f107202a4a48d9b314c49978a3c681161ca55dbf4e1') throw new Error('Plant rank zero5 successor ledger SHA-256 mismatch');
const rankZeroFiveEntries=JSON.parse(rankZeroFiveBytes).changes;
const strictRankZeroFiveIds=new Set(rankZeroFiveEntries.map(c=>c.id));
// A later reading of the species account supersedes one blank60 distribution.
const specimenBytes = fs.readFileSync(new URL('../../data/source_audits/plant-profile-specimen-2026-12-27.json', import.meta.url));
if (crypto.createHash('sha256').update(specimenBytes).digest('hex') !== '2b8fee71aaed6a28c78b68f524f4e46d397eaf4ba3e2b6c50bb2fb17e177ee25') throw new Error('Plant specimen ledger SHA-256 mismatch');
export const specimenReview = JSON.parse(specimenBytes);
const blankLedger=JSON.parse(blankBytes);
const blankEntries=blankLedger.changes;
const strictBlankIds=new Set(blankEntries.map(c=>c.id));
const rankEntries=JSON.parse(rankBytes).changes;
const strictRankIds=new Set(rankEntries.map(c=>c.id));
const habitatEntries=JSON.parse(habitatBytes).changes;
const strictHabitatIds=new Set(habitatEntries.map(c=>c.id));
const exactRow=(row,expected)=>Object.keys(row).length===Object.keys(expected).length&&Object.entries(expected).every(([k,v])=>row[k]===v);
const entries=[...JSON.parse(ledgerBytes).changes,...JSON.parse(laterBytes).changes,...JSON.parse(nextBytes).changes,...habitatEntries,...rankEntries,...blankEntries,...boundaryEntries,...blank40Entries,...blank60Entries,...nonblank97Entries,...diagnosticEntries,...spelling2355Entries,...rankZeroFiveEntries];
const fields = c => Object.keys(c.before).filter(k => c.before[k] !== c.after[k]);
if (!exactRow(blank60Entries.find(c => c.id === specimenReview.id).after, specimenReview.before)) {
  throw new Error('Specimen review must match the original blank60 record');
}
function habitat55Predecessor(row) {
 const c=habitat55ById.get(row.profile_id);
 if (!c) return row;
 if (exactRow(row,c.before)||exactRow(row,c.after)) return {...c.before};
 // Keep the earlier rank guard's diagnostic for its overlapping row.
 if (strictRankIds.has(row.profile_id)) throw new Error('Rank successor row changed: '+row.profile_id);
 throw new Error('Habitat55 successor row changed: '+row.profile_id);
}
const lookup = (input, field, useLatest=true) => {
 if (useLatest && field === 'distribution' && exactRow(input, specimenReview.after)) return specimenReview;
 const c=habitat55ById.get(input.profile_id);
 if (useLatest&&field==='habitat'&&c&&(exactRow(input,c.after)||exactRow(input,c.before))) return c;
 const row=useLatest?habitat55Predecessor(input):input;
 return entries.find(c => c.id === row.profile_id && c.before.source === row.source && c.before.plant_name === row.plant_name && ((strictBoundaryIds.has(c.id)||strictBlank40Ids.has(c.id)||strictBlank60Ids.has(c.id)||strictBlank97Ids.has(c.id)||strictDiagnosticIds.has(c.id)||strictSpelling2355Ids.has(c.id)||strictRankZeroFiveIds.has(c.id))?(exactRow(row,c.before)||exactRow(row,c.after)):(c.before.page === row.page && c.before.printed_page === row.printed_page)) && fields(c).includes(field));
};
export const isOriginalSuccessorValue = (row, field, value) => lookup(row, field)?.after[field] === value;
export const originalSuccessorExpected = (row, field, expected) => {
 const entry = lookup(row, field);
 if (!entry) return expected;
 if (entry.before[field] !== expected) throw new Error('Original-image plant successor disagrees with prior ledger: ' + entry.id + ':' + field);
 return entry.after[field];
};
// For each reviewed row, reverse only exact new values. All legacy checks operate unchanged.
export function restorePriorOriginalValues(rows) {
 return rows.map(input => {
   const row=habitat55Predecessor(exactRow(input, specimenReview.after) ? specimenReview.before : input);
   const entry = entries.find(c => c.id === row.profile_id);
   if (!entry) return row;
   if (strictBoundaryIds.has(entry.id)||strictBlank40Ids.has(entry.id)||strictBlank60Ids.has(entry.id)||strictBlank97Ids.has(entry.id)||strictDiagnosticIds.has(entry.id)||strictSpelling2355Ids.has(entry.id)||strictRankZeroFiveIds.has(entry.id)) {
      if (!exactRow(row,entry.before) && !exactRow(row,entry.after)) throw new Error('Boundary successor row changed: '+entry.id);
      return {...entry.before};
   }
   // For these two new habitat corrections, only the full audited predecessor
   // or successor may be replayed; the production --check requires successor.
   if (strictHabitatIds.has(entry.id) && !exactRow(row,entry.before) && !exactRow(row,entry.after)) throw new Error('Habitat successor row changed: '+entry.id);
   if (strictRankIds.has(entry.id) && !exactRow(row,entry.before) && !exactRow(row,entry.after)) throw new Error('Rank successor row changed: '+entry.id);
   if (strictBlankIds.has(entry.id) && !exactRow(row,entry.before) && !exactRow(row,entry.after)) throw new Error('Blank identity successor row changed: '+entry.id);
   const out = {...row};
   for (const field of fields(entry)) {
      if (!lookup(row, field, false) || ![entry.before[field], entry.after[field]].includes(row[field])) throw new Error('Original-image plant successor source value changed: ' + entry.id + ':' + field);
      out[field] = entry.before[field];
   }
   return out;
 });
}
export function applyOriginalSuccessors(rows) {
 for (const entry of entries) {
   const matches = rows.filter(row => row.profile_id === entry.id);
   if (matches.length !== 1) throw new Error('Original-image plant successor missing or repeated: ' + entry.id);
   const row = matches[0];
   if (strictBoundaryIds.has(entry.id)||strictBlank40Ids.has(entry.id)||strictBlank60Ids.has(entry.id)||strictBlank97Ids.has(entry.id)||strictDiagnosticIds.has(entry.id)||strictSpelling2355Ids.has(entry.id)||strictRankZeroFiveIds.has(entry.id)) {
      if (!exactRow(row,entry.before)) throw new Error('Boundary predecessor row changed: '+entry.id);
      Object.assign(row,entry.after);continue;
   }
   if (strictHabitatIds.has(entry.id) && !exactRow(row,entry.before)) throw new Error('Habitat predecessor row changed: '+entry.id);
   if (strictRankIds.has(entry.id) && !exactRow(row,entry.before)) throw new Error('Rank predecessor row changed: '+entry.id);
   if (strictBlankIds.has(entry.id) && !exactRow(row,entry.before)) throw new Error('Blank identity predecessor row changed: '+entry.id);
   for (const field of fields(entry)) {
      if (!lookup(row, field, false) || row[field] !== entry.before[field]) throw new Error('Original-image plant successor prior value changed: ' + entry.id + ':' + field);
      row[field] = entry.after[field];
   }
 }
 // Apply this exact successor only after all disjoint/overlapping older changes.
 for(const c of [...habitat55Entries, specimenReview]) {
  const matches=rows.filter(row=>row.profile_id===c.id);
  if(matches.length!==1) throw new Error('Plant successor missing or repeated: '+c.id);
  if(!exactRow(matches[0],c.before)) throw new Error('Plant predecessor row changed: '+c.id);
  Object.assign(matches[0],c.after);
 }
}


// The historical edit-distance OCR heuristic cannot distinguish two real
// infraspecific pairs on the same original page. Permit only these two
// fully sealed distinct pairs, not any general rank or name exception.
export function isOriginalDistinctPlantPair(first,second) {
 try {first=habitat55Predecessor(first);second=habitat55Predecessor(second);} catch {return false;}
 return blankLedger.distinctPairs.some(({first:a,second:b})=>
  (exactRow(first,a)&&exactRow(second,b))||(exactRow(first,b)&&exactRow(second,a)));
}
