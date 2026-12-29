import {projectThreeSourceRoleRaw} from '../scripts/lib/threeSourceRoleHistory.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import Papa from 'papaparse';
import { normalizeHostRecord } from '../src/utils/hostRecord.js';
import { convertNormalizedDataToStandardFormat } from '../src/utils/normalizedDataParser.js';
import { getExactSourceNonfeedingOwner, getSourceNonfeedingEvidence, isSourceNonfeedingEvidence, isNamedSubstrateEvidence } from '../src/utils/sourceNonfeedingEvidence.js';
import { getPlantRecordRole } from '../src/utils/flowerVisitPlants.js';
import { buildInsectRecords } from '../scripts/lib/meta/ja/insectRecords.mjs';

const ownerId = 'species-0910';
const marker = 'stdIII-p214-deadwood-substrate';
const named = new Set(['hostplant-901814','hostplant-901815','hostplant-901816']);
const ids = ['hostplant-000461','hostplant-000462','hostplant-901814','hostplant-901815','hostplant-901816'];
const digest = b => createHash('sha256').update(b).digest('hex');
const rowDigest = row => digest(JSON.stringify(Object.fromEntries(Object.entries(row).sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0))));
const read = (folder,file) => fs.readFileSync(new URL(`../${folder}/${file}.csv`,import.meta.url));
const csv = (file) => {
  const parsed = Papa.parse(read('normalized_data',file).toString('utf8'), {header:true,skipEmptyLines:true});
  assert.deepEqual(parsed.errors,[]);
  return parsed.data;
};
const rows = Object.fromEntries(['insects','hostplants','general_notes','plant_profiles'].map(file=>[file,csv(file)]));
const I = rows.insects.filter(row => row.insect_id === ownerId);
const H = rows.hostplants.filter(row => row.insect_id === ownerId);
const N = rows.general_notes.filter(row => row.insect_id === ownerId);
const expectedOwner = {
  "insect_id": "species-0910",
  "family": "Oecophoridae",
  "family_jp": "マルハキバガ科",
  "subfamily": "Oecophorinae",
  "subfamily_jp": "マルハキバガ亜科",
  "tribe": "",
  "tribe_jp": "",
  "genus": "Schiffermuelleria",
  "subgenus": "",
  "species": "zelleri",
  "subspecies": "",
  "author": "(Christoph)",
  "year": "1882",
  "japanese_name": "カノコマルハキバガ",
  "old_japanese_name": "",
  "alternative_name": "",
  "other_names": "",
  "scientific_name": "Schiffermuelleria zelleri (Christoph, 1882)",
  "synonyms": "",
  "changes_since_standard": "",
  "notes": ""
};
const expectedRowHashes = {
  "hostplant-901814": "bed2e77a40dd66720c0843a963ddacc8138c2a8f8da2c7776304ddf4e3cdfcbc",
  "hostplant-901815": "86dd0ac7a075f665ed5691dc6bca0bc54cf43fd38d7af8e69213a5fc5462a28c",
  "hostplant-901816": "d528c2cdef653a29a6a0f67d6c30403f3cd0798f4f97ac3a2a4ffcced0912526",
  "hostplant-000461": "3703555bdefe33f94d7c35c5551c2c253677bc5ddb7e6658eccddcb15ddb3eb2",
  "hostplant-000462": "d4c0603b4d0f47d66f08b6d1fde9c8f0d2dad361dcc4e44d0417e092207043a3",
  "note-999345": "309283d24c9897d5e3fb9abacd926e64c3fa92fb81a5859c9ee6939263376cd3",
  "note-999961": "c29f53adb0730fd2198dc08efa49352358a372a364bfa9fbf55ca71b3f4cfa2c"
};
const normalized = (i,h,n=N) => Object.values(convertNormalizedDataToStandardFormat(i,h,n)).flat();
const staticResult = (i,h,n=N) => buildInsectRecords({insectsData:i,hostplantsData:h,generalNotesData:n});
const details = xs => xs.flatMap(x=>x.hostPlantsDetailed || []);
const checkNoMarker = (i,h,label) => {
  for (const [pipeline, records] of [['runtime',details(normalized(i,h))],['static',details(staticResult(i,h).insects)]]) {
    assert.ok(!records.some(isSourceNonfeedingEvidence), `${pipeline}: ${label}`);
    assert.ok(!records.some(isNamedSubstrateEvidence), `${pipeline}: ${label}`);
  }
};
const checkRecord = (r,raw) => {
  assert.equal(r.recordId,raw.record_id);
  assert.equal(r.name,raw.plant_name);
  assert.equal(r.family,raw.plant_family);
  assert.equal(r.observationType,raw.observation_type);
  assert.equal(r.plantPart,raw.plant_part);
  assert.equal(r.lifeStage,raw.life_stage);
  assert.equal(r.reference,raw.reference);
  assert.equal(r.notes,raw.notes);
  assert.equal(r.resourceType,'substrate');
  assert.equal(r.isFlowerVisit,false);
  assert.equal(r.sourceNonfeedingEvidence,marker);
  assert.equal(isNamedSubstrateEvidence(r),named.has(raw.record_id));
  if (!named.has(raw.record_id)) assert.ok(!Object.hasOwn(r,'namedSubstrateEvidence'));
  assert.equal(getPlantRecordRole(r),'other');
};

test('H0910 source fixture exact owner and five H/two N row hashes; release raw and public mirrors unchanged',()=>{
  assert.deepEqual(I,[expectedOwner]);
  assert.equal(rowDigest(I[0]),'25eb27be05ad38fd61f091e935a32ebe3806ac04d2464bb0c7351f7a2f2c7b43');
  assert.deepEqual(H.map(r=>r.record_id),ids);
  assert.equal(N.length,2);
  for(const row of [...H,...N]) assert.equal(rowDigest(row),expectedRowHashes[row.record_id],row.record_id);
  // Release-specific raw boundary at upstream commit 845d63b17627cc39b9d087ee29f2add9fd9714cc;
  // if a later source batch legitimately changes a
  // table, project its exact history inverse before checking this fixed SHA.
  const seals = {
  "insects": [
    10073,
    "45e3494e53a6227e416b0d63e1c3bb19e3f8b4ca1606bc4d0a47cc0539941f3f"
  ],
  "hostplants": [
    22128,
    "2023f1e0326149d687ac7e6776610ffe2c89bd69077a0d0556416a59c724f9b5"
  ],
  "general_notes": [
    9635,
    "c606a1917b3934f66510c96d80c923c16bafbb226ed97222b6e9ffe5bcb22206"
  ],
  "plant_profiles": [
    4884,
    "bd6f81b304d27cbb51b513f5c015bb218de646699b47de88f3e4934ce5b5834e"
  ]
};
  const ledgerBytes = fs.readFileSync(new URL('../data/source_audits/pending-eight-845d63b-rebase-2026-12-28.json', import.meta.url));
  assert.equal(digest(ledgerBytes),'55dffc05be49e09b61bc3159aca764da851dd9cdcd535f80933b89c52de2566b');
  const ledger = JSON.parse(ledgerBytes);
  for (const [file,[count,sha]] of Object.entries(seals)) {
    const live=read('normalized_data',file);
    const bytes=projectThreeSourceRoleRaw(`normalized_data/${file}.csv`,live,{strict:true});
    const entry=ledger.files[`normalized_data/${file}.csv`];
    let prior=bytes;
    if (entry) {
      assert.equal(digest(bytes),entry.after_sha,file);
      const lines=bytes.toString('utf8').match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
      for (const x of [...entry.edits].reverse()) {
        assert.deepEqual(lines.slice(x.afterAt,x.afterAt+x.after.length),x.after);
        lines.splice(x.afterAt,x.after.length,...x.before);
      }
      prior=Buffer.from(lines.join(''));
      assert.equal(digest(prior),entry.before_sha,file);
    }
    const priorRows = Papa.parse(prior.toString('utf8'), {header:true,skipEmptyLines:true});
    assert.deepEqual(priorRows.errors,[]);
    assert.equal(priorRows.data.length,count,file);
    assert.equal(digest(prior),sha,file);
    if(file!=='plant_profiles') assert.deepEqual(read('public',file),live,file);
  }
});
test('both live normalizers preserve all five exact literal evidence records and named3/generic2 distinction',()=>{
  const runtime=normalized(I,H);
  const stat=staticResult(I,H);
  assert.equal(runtime.length,1);
  assert.equal(stat.insects.length,1);
  assert.deepEqual(runtime[0].hostPlants,[]);
  assert.equal(stat.insects[0].hostPlants,'不明');
  assert.equal(stat.hostPlantsMap.size,0);
  for (const records of [details(runtime),details(stat.insects)]) {
    assert.deepEqual(records.map(r=>r.recordId),ids);
    for (let i=0;i<H.length;i++) checkRecord(records[i],H[i]);
  }
  assert.equal(runtime[0].generalNotes.length,2);
  assert.equal(stat.insects[0].generalNotes.length,2);
  assert.equal(runtime[0].emergenceTime, '成虫は5〜9月に得られ、年1化。');
  assert.equal(stat.insects[0].emergenceTime, runtime[0].emergenceTime);
});
test('all 45 individual raw H field mutations fail closed in helper and both pipelines',()=>{
  assert.equal(H.length*Object.keys(H[0]).length,45);
  for (const raw of H) for (const key of Object.keys(raw)) {
    const mutated={...raw,[key]:raw[key]+'●'};
    const label=raw.record_id+':'+key;
    assert.deepEqual(getSourceNonfeedingEvidence(mutated,I[0]),{},label);
    assert.equal(isSourceNonfeedingEvidence(normalizeHostRecord(mutated,I[0])),false,label);
    checkNoMarker(I,[mutated],label);
  }
});
test('each of 21 exact owner fields, omitted/extra owner field, and absent/duplicate owner fail closed',()=>{
  assert.equal(Object.keys(expectedOwner).length,21);
  for (const key of Object.keys(expectedOwner)) {
    const mutated={...expectedOwner,[key]:expectedOwner[key]+'●'};
    assert.equal(getExactSourceNonfeedingOwner([mutated]),undefined,key);
    assert.deepEqual(getSourceNonfeedingEvidence(H[0],mutated),{},key);
    checkNoMarker([mutated],H,key);
  }
  const {notes: _omit,...missingField}=expectedOwner;
  for (const [label,i] of [
    ['missing owner',[]],['omitted field',[missingField]],['extra field',[{...expectedOwner,extra:''}]],
    ['duplicate exact owner',[expectedOwner,{...expectedOwner}]],
    ['trimmed ID duplicate',[expectedOwner,{...expectedOwner,insect_id:' '+ownerId}]],
    ['conflicting duplicate',[expectedOwner,{...expectedOwner,notes:'conflict'}]],
  ]) {
    assert.equal(getExactSourceNonfeedingOwner(i),undefined,label);
    checkNoMarker(i,H,label);
  }
});
test('duplicate source H identity cannot certify any row with the duplicated ID; missing rows never synthesized',()=>{
  for(const raw of H) {
    for (const duplicate of [{...raw},{...raw,notes:raw.notes+' conflict'},{...raw,record_id:' '+raw.record_id},{...raw,insect_id:'fixture-unrelated'}]) {
      for(const input of [[...H,duplicate],[duplicate,...H]]) {
        for (const [pipeline,records] of [
          ['runtime',details(normalized(I,input))],
          ['static',details(staticResult(I,input).insects)],
        ]) {
          const matching=records.filter(r=>r.recordId===raw.record_id);
          assert.ok(matching.length>0,pipeline+':'+raw.record_id+':retain evidence');
          assert.ok(matching.every(r=>!isSourceNonfeedingEvidence(r)),pipeline+':'+raw.record_id);
          assert.deepEqual(records.filter(isSourceNonfeedingEvidence).map(r=>r.recordId),ids.filter(id=>id!==raw.record_id),pipeline+':preserve unaffected four');
        }
      }
    }
    for(const records of [details(normalized(I,H.filter(r=>r!==raw))),details(staticResult(I,H.filter(r=>r!==raw)).insects)])
      assert.ok(!records.some(r=>r.recordId===raw.record_id));
  }
});
test('unrelated same-name source text and non-target H identities do not receive marker',()=>{
  const unrelated={...expectedOwner,insect_id:'fixture-nonfeeding-unrelated',scientific_name:'Fixture unrelated'};
  const copied={...H[2],insect_id:unrelated.insect_id,record_id:'fixture-nonfeeding-copy'};
  assert.deepEqual(getSourceNonfeedingEvidence(copied,I[0]),{});
  checkNoMarker([unrelated],[copied],'unrelated copied source text');
  const independent={...H[2],record_id:'fixture-independent-feeding',plant_part:'葉',notes:'幼虫が葉を摂食した'};
  for(const records of [details(normalized(I,[...H,independent])),details(staticResult(I,[...H,independent]).insects)]) {
    const record=records.find(r=>r.recordId===independent.record_id);
    assert.ok(record);
    assert.equal(isSourceNonfeedingEvidence(record),false);
    assert.equal(getPlantRecordRole(record),'host');
    assert.equal(records.filter(isSourceNonfeedingEvidence).length,5);
  }
});
