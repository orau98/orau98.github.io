import { projectNext33PriorRows } from '../scripts/lib/next33History.mjs';
import { readPlantNameAudit } from '../scripts/lib/plantNameHistory.mjs';
import { beforeSakabeConsolidation } from './helpers/adult-ecology-history.mjs';
import { audit as ecologyAudit } from './helpers/adult-ecology-history.mjs';
import {memo1,projectMemo1PriorRaw} from './helpers/fifteenth-memo1-successor.mjs';
import {hhb17,projectFourteenthPriorRaw} from './helpers/fourteenth-hhb17-successor.mjs';
import {myrica6024} from './helpers/jhj154-myrica-gale-successor.mjs';
import {tamadera21795} from './helpers/tamadera2025-21795-successor.mjs';
import {projectJhj40Predecessor,jhj40Fixture} from './helpers/jhj40-successor.mjs';
import {jhj16Fixture,projectJhj16Predecessor} from './helpers/jhj16-successor.mjs';
import {jhj22Fixture,projectJhj22Predecessor} from './helpers/jhj22-successor.mjs';
import {condition4Fixture} from './helpers/condition4-successor.mjs';
import {projectNominal2Successor} from './helpers/nominal2-successor.mjs';
import {projectPage104Predecessor} from './helpers/page104-successor.mjs';
import {preyResidual9} from './helpers/prey-residual9-successor.mjs';
import {projectToPriorPrey11} from './helpers/nonplant-data11-successor.mjs';
import { projectExactCitationPredecessor } from '../scripts/lib/sayabaneSourceHistory.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Papa from 'papaparse';
import { normalizeHostRecord } from '../src/utils/hostRecord.js';
import { convertNormalizedDataToStandardFormat } from '../src/utils/normalizedDataParser.js';
import { isFlowerVisitRecord, getPlantRecordRole } from '../src/utils/flowerVisitPlants.js';
import { getFoodWebPlantRole } from '../src/utils/foodWebRelations.js';
import { readH006170Restoration, projectH006170Raw, readH913375, projectH913375Raw } from '../scripts/lib/shirozuHara.mjs';
import { buildPlantDisplayData } from '../src/utils/insectCardData.js';
import { getObservationTypePresentation, groupObservationEvidence } from '../src/utils/observationType.js';
import { getSourceLink } from '../src/utils/sourceLinks.js';
import { bibliography } from '../src/utils/bibliography.js';
import { parseIntegratedHostPlants, convertLegacyToIntegratedFormat } from '../src/utils/integratedDataParser.js';

const readCsv = (path) => Papa.parse(fs.readFileSync(new URL(path, import.meta.url), 'utf8'), {
  header: true,
  skipEmptyLines: true,
}).data;

test('unspecified stage, plant part and observation remain empty for every source and resource', () => {
  for (const reference of ['日本産タマムシ大図鑑', '日本原色アブラムシ図鑑', '日本のハマキガ1', '日本産カミキリムシ', '']) {
    for (const plant_name of ['アデク', '枯死木']) {
      const record = normalizeHostRecord({ record_id: 'source-1', plant_name, reference });
      assert.equal(record.recordId, 'source-1');
      assert.equal(record.observationType, '');
      assert.equal(record.plantPart, '');
      assert.equal(record.lifeStage, '');
      assert.equal(record.isFlowerVisit, false);
    }
  }
});

test('explicit evidence remains intact and an unknown stage is not inferred to be an adult visit', () => {
  assert.equal(isFlowerVisitRecord({ lifeStage: '', plantPart: '花' }), false);
  assert.equal(isFlowerVisitRecord({ lifeStage: '幼虫', plantPart: '花' }), false);
  assert.equal(isFlowerVisitRecord({ lifeStage: '成虫', plantPart: '花' }), true);
  assert.equal(isFlowerVisitRecord({ lifeStage: '成虫', plantPart: '花梗' }), false);
  assert.equal(isFlowerVisitRecord({ lifeStage: '成虫', plantPart: '花', isFlowerVisit: false }), false);
  assert.equal(isFlowerVisitRecord({ lifeStage: '成虫', plantPart: '花', notes: '成虫による花の食害を確認した' }), false);
  assert.equal(isFlowerVisitRecord({ lifeStage: '成虫', plantPart: '花', notes: '花で吸蜜。花の食害は確認できなかった' }), true);
  const row = normalizeHostRecord({ observation_type: '野外（海外）', plant_part: '葉', life_stage: '幼虫' });
  assert.equal(row.observationType, '野外（海外）');
  assert.equal(row.plantPart, '葉');
  assert.equal(row.lifeStage, '幼虫');
});

test('all retained normalized host records preserve source metadata instead of fabricating defaults', () => {
  const hosts = readCsv('../normalized_data/hostplants.csv');
  const converted = convertNormalizedDataToStandardFormat(readCsv('../normalized_data/insects.csv'), hosts, []);
  const records = new Map(Object.values(converted).flat().flatMap((insect) => insect.hostPlantsDetailed || []).map((row) => [row.recordId, row]));
  let blanks = 0;
  for (const source of hosts) {
    const output = records.get(source.record_id);
    if (!output) continue; // invalid names and separately audited taxon merges are not display records
    for (const [raw, field] of [['observation_type', 'observationType'], ['life_stage', 'lifeStage'], ['plant_part', 'plantPart']]) {
      assert.equal(output[field], (source[raw] || '').trim(), `${source.record_id}: ${raw}`);
    }
    if (!source.observation_type) blanks += 1;
  }
  // Count source-verified records whose observation class was originally unknown
  // but is now explicit. Retain the historical coverage floor without penalizing
  // original-evidence corrections, or accepting unrelated invented categories.
  const byId = new Map(hosts.map(row => [row.record_id, projectExactCitationPredecessor(projectPage104Predecessor(row))]));
  const corrected = new Set();
  for (const name of [
    'jinbo-yanagita-1982-direct-2026-12-23.json',
    'sayabane-adult-feeding-original-2026-12-23.json',
    'zukan2-zukan3-tamamushi-direct-2026-12-23.json',
  ]) {
    const audit = JSON.parse(fs.readFileSync(new URL('../data/source_audits/' + name, import.meta.url), 'utf8'));
    for (const c of audit.changes) {
      if (c.before && !c.before.observation_type && c.after?.observation_type && records.has(c.id)) {
        assert.deepEqual(byId.get(c.id), c.after, c.id);
        corrected.add(c.id);
      }
    }
  }
  assert.ok(corrected.size <= 95, 'bounded previous original-evidence correction coverage');
  const nonfeeding = JSON.parse(fs.readFileSync(new URL('../data/source_audits/nonfeeding-roles-direct-2026-12-23.json', import.meta.url), 'utf8'));
  const nonfeedingBlankIds = new Set();
  for (const c of nonfeeding.changes) {
    assert.deepEqual(byId.get(c.id), c.after, c.id);
    if (!c.before.observation_type && c.after.observation_type && records.has(c.id)) {
      assert.ok(!corrected.has(c.id), c.id);
      nonfeedingBlankIds.add(c.id);
      corrected.add(c.id);
    }
  }
  assert.equal(nonfeedingBlankIds.size, 7, 'exact verified new nonfeeding coverage');
  assert.ok(corrected.size <= 102, 'bounded historical plus nonfeeding original evidence');
  const homonym = JSON.parse(fs.readFileSync(new URL('../data/source_audits/suzumushi-homonym-original-2026-12-23.json', import.meta.url), 'utf8'));
  const butterfly = JSON.parse(fs.readFileSync(new URL('../data/source_audits/two-butterfly-independent-sources-2026-12-23.json', import.meta.url), 'utf8'));
  const newEvidence = [homonym, ...butterfly.new_candidates];
  assert.equal(newEvidence.length, 3);
  for (const change of newEvidence) {
    const id = change.after.record_id;
    assert.deepEqual(byId.get(id), change.after, id);
    assert.equal(change.before.observation_type, '', id);
    assert.ok(change.after.observation_type && records.has(id) && !corrected.has(id), id);
    corrected.add(id);
  }
  assert.ok(corrected.size <= 105, 'bounded historical plus exact recent source evidence');
  const newlyExplicit=new Set();
  for(const c of preyResidual9){
    if(!c.before.observation_type && c.after.observation_type){
      assert.deepEqual(byId.get(c.id),c.after,c.id);
      assert.ok(records.has(c.id)&&!corrected.has(c.id),c.id);
      newlyExplicit.add(c.id);
      corrected.add(c.id);
    }
  }
  assert.deepEqual(newlyExplicit,new Set(['hostplant-906724','hostplant-913414','hostplant-906711','hostplant-906047']));
  assert.ok(corrected.size <= 109, 'bounded prior plus four exact original-evidence observation categories');
  const condition4BlankIds=new Set();
  for(const c of condition4Fixture.changes){
    assert.deepEqual(byId.get(c.id),c.after,c.id);
    if(!c.before.observation_type&&c.after.observation_type){
      assert.ok(records.has(c.id)&&!corrected.has(c.id),c.id);
      condition4BlankIds.add(c.id);
      corrected.add(c.id);
    }
  }
  assert.deepEqual(condition4BlankIds,new Set(['hostplant-913383','hostplant-905897','hostplant-907311']));
  assert.ok(corrected.size<=112,'bounded prior plus three exact original-evidence rearing categories');
  const glenea = JSON.parse(fs.readFileSync(new URL('../data/source_audits/glenea-adult-traces-unconfirmed16-2026-12-23.json',import.meta.url),'utf8'));
  const gleneaBlankIds=new Set();
  for (const c of glenea.changes) {
    const {__recordIndex,...actual}=hosts.find(row=>row.record_id===c.id);
    assert.deepEqual(actual,c.after,c.id);
    assert.equal(c.before.observation_type,'',c.id);
    assert.equal(c.after.observation_type,'摂食未確認',c.id);
    assert.ok(records.has(c.id)&&!corrected.has(c.id),c.id);
    gleneaBlankIds.add(c.id);
    corrected.add(c.id);
  }
  assert.equal(gleneaBlankIds.size,16);
  assert.ok(corrected.size<=128,'bounded prior plus sixteen exact unconfirmed feeding categories');
  const sugi165=JSON.parse(fs.readFileSync(new URL('../data/source_audits/sugi165-pupa-original-2026-12-23.json',import.meta.url),'utf8'));
  const sugiLive=hosts.find(row=>row.record_id===sugi165.id);
  const {__recordIndex,...sugiRow}=sugiLive;
  assert.deepEqual(sugiRow,sugi165.after);
  assert.equal(sugi165.before.observation_type,'');
  assert.equal(sugi165.id,'hostplant-906664');
  assert.ok(records.has(sugi165.id)&&!corrected.has(sugi165.id));
  assert.equal(sugiRow.observation_type,'採集植物');
  corrected.add(sugi165.id);
  assert.ok(corrected.size<=129,'bounded prior plus one exact original pupal collection');


  const jhj22BlankIds=new Set();
  const currentRows=new Map(hosts.map(r=>[r.record_id,r]));
  for(const c of jhj22Fixture.changes){
    assert.deepEqual(projectJhj22Predecessor(currentRows.get(c.id)),c.before,c.id);
    if(!c.before.observation_type && c.after.observation_type){
      assert.ok(records.has(c.id)&&!corrected.has(c.id),c.id);
      corrected.add(c.id);
      jhj22BlankIds.add(c.id);
    }
  }
  assert.deepEqual(jhj22BlankIds,new Set(['hostplant-905896','hostplant-905905','hostplant-905910','hostplant-913243','hostplant-905939','hostplant-906052','hostplant-906053','hostplant-906709','hostplant-913418','hostplant-905949','hostplant-905982','hostplant-913281','hostplant-905950','hostplant-913280','hostplant-905988','hostplant-905989','hostplant-905999','hostplant-907336','hostplant-913327','hostplant-913354']));
  assert.ok(corrected.size<=149,'bounded prior plus twenty exact JHJ original observations');

  const jhj16BlankIds=new Set();
  for(const c of jhj16Fixture.changes){
    let current = currentRows.get(c.id);
    if (c.id === 'hostplant-913361') {
      // 岩崎（1989）の再読は注記だけを補う。従来の区分は空欄のまま照合。
      const [{ before, after }] = ecologyAudit.hosts.reviews.find(g => g.source === 'iwasaki89').rows;
      assert.deepEqual(current, after);
      assert.deepEqual(before, c.after);
      assert.deepEqual(after, { ...before, notes: current.notes });
      current = before;
    }
    assert.deepEqual(projectJhj16Predecessor(current),c.before,c.id);
    if(!c.before.observation_type && c.after.observation_type){
      assert.ok(records.has(c.id)&&!corrected.has(c.id),c.id);
      corrected.add(c.id);
      jhj16BlankIds.add(c.id);
    }
  }
  assert.deepEqual(jhj16BlankIds,new Set(['hostplant-913382','hostplant-906670','hostplant-913368','hostplant-913369','hostplant-905966','hostplant-905898','hostplant-906049']));
  assert.ok(corrected.size<=156,'bounded prior plus seven exact JHJ original observations');

  const jhj40BlankIds=new Set();
  for(const c of jhj40Fixture.changes){
    assert.deepEqual(projectJhj40Predecessor(currentRows.get(c.id)),c.before,c.id);
    if(!c.before.observation_type&&c.after.observation_type){
      assert.ok(records.has(c.id)&&!corrected.has(c.id),c.id);
      corrected.add(c.id);jhj40BlankIds.add(c.id);
    }
  }
  assert.deepEqual(jhj40BlankIds,new Set(['hostplant-906686','hostplant-906737','hostplant-913219','hostplant-913245','hostplant-913337','hostplant-913353','hostplant-913397','hostplant-913405','hostplant-907291','hostplant-913312','hostplant-913332','hostplant-913338','hostplant-913351','hostplant-913362','hostplant-913370','hostplant-913396','hostplant-913403','hostplant-913407','hostplant-913421']));
  assert.ok(corrected.size<=175,'bounded prior plus nineteen exact JHJ and original observations');

  // These two original blank-observation rows were archived because their
  // plant names duplicate different, incorrectly generalized taxon relations.
  // Preserve the historical coverage floor with their exact archived records.
  const archived=JSON.parse(fs.readFileSync(new URL('../data/source_audits/hostplant-duplicate-archive2-2026-12-23.json',import.meta.url),'utf8'));
  assert.deepEqual(archived.changes.map(c=>c.retired.record_id),['hostplant-905931','hostplant-905936']);
  for(const c of archived.changes){
    assert.equal(c.retired.observation_type,'');
    assert.ok(!records.has(c.retired.record_id) && !byId.has(c.retired.record_id));
    assert.ok(records.has(c.retained.record_id));
    assert.equal(c.retired.notes,c.retained.notes);
  }
  const myricaArchive=myrica6024.archived[0],myricaChange=myrica6024.changed[0];
  assert.equal(myricaArchive.retired.record_id,'hostplant-906046');
  assert.equal(myricaArchive.retired.observation_type,'');
  assert(!records.has(myricaArchive.retired.record_id)&&!byId.has(myricaArchive.retired.record_id));
  assert.deepEqual(byId.get(myricaChange.after.record_id),myricaChange.after);
  assert.ok(records.has(myricaChange.after.record_id));
  assert.equal(myricaArchive.retired.notes,myricaChange.after.notes);
  const archivedBlankCount=archived.changes.length+1;
  // One historically blank observation was verified against the atlas on Dec 23,
  // then superseded by the original collector's later correction. Keep it in
  // historical coverage only, not as a live or duplicate observation.
  const tamaderaHost=tamadera21795.changes['hostplants.csv'];
  const tamaderaEarlier=JSON.parse(fs.readFileSync(new URL('../data/source_audits/zukan2-zukan3-tamamushi-direct-2026-12-23.json',import.meta.url),'utf8')).changes.find(c=>c.id==='hostplant-909199');
  assert.equal(tamaderaEarlier.before.observation_type,'');
  assert.deepEqual(tamaderaEarlier.after,tamaderaHost.before);
  assert.ok(!records.has(tamaderaHost.before.record_id)&&!byId.has(tamaderaHost.before.record_id)&&!corrected.has(tamaderaHost.before.record_id));
  const {__recordIndex:_tamaderaIndex,...tamaderaLive}=hosts.find(r=>r.record_id===tamaderaHost.after.record_id);
  assert.deepEqual(tamaderaLive,tamaderaHost.after);
  assert.ok(records.has(tamaderaHost.after.record_id));
  const supersededHistoricCorrectionCount=1;
  // The HHB17 correction is source-specific: two formerly unknown classes now
  // have literal literature evidence, and two formerly unknown records were
  // archived because their cited source did not support the attribution.
  // Verify the exact authenticated predecessor, not a relaxed coverage floor.
  const hhbPriorRaw=projectFourteenthPriorRaw(fs.readFileSync(new URL('../normalized_data/hostplants.csv',import.meta.url)), 'hostplants', {strict:true});
  const hhbPrior=Papa.parse(hhbPriorRaw.toString('utf8'),{header:true,skipEmptyLines:true});
  assert.deepEqual(hhbPrior.errors,[]);
  const hhbPriorMap=new Map(hhbPrior.data.map(r=>[r.record_id,r]));
  const hhbPriorModel=convertNormalizedDataToStandardFormat(readCsv('../normalized_data/insects.csv'),hhbPrior.data,[]);
  const hhbPriorDisplay=new Set(Object.values(hhbPriorModel).flat().flatMap(i=>i.hostPlantsDetailed||[]).map(r=>r.recordId));
  const hhbExplicit=new Set(),hhbArchived=new Set();
  for(const c of hhb17.rows){
    assert.deepEqual(hhbPriorMap.get(c.id),c.before,c.id);
    if(c.after===null){assert.ok(!currentRows.has(c.id)&&!records.has(c.id),c.id);}
    else {assert.deepEqual(currentRows.get(c.id),c.after,c.id);assert.ok(records.has(c.id),c.id);}
    if(c.before.observation_type!=='')continue;
    assert.ok(hhbPriorDisplay.has(c.id)&&!corrected.has(c.id),c.id);
    if(c.after===null)hhbArchived.add(c.id);
    else {assert.equal(c.after.observation_type,'文献',c.id);hhbExplicit.add(c.id);}
  }
  assert.deepEqual(hhbExplicit,new Set(['hostplant-007267','hostplant-007268']));
  assert.deepEqual(hhbArchived,new Set(['hostplant-007277','hostplant-007278']));
  const hhbHistoricalCoverage=hhbExplicit.size+hhbArchived.size;
  const memoPriorRaw=projectMemo1PriorRaw(fs.readFileSync(new URL('../normalized_data/hostplants.csv',import.meta.url)),'hostplants',{strict:true});
  const memoPrior=Papa.parse(memoPriorRaw.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(memoPrior.errors,[]);
  const memoPriorMap=new Map(memoPrior.data.map(r=>[r.record_id,r]));
  const memoPriorModel=convertNormalizedDataToStandardFormat(readCsv('../normalized_data/insects.csv'),memoPrior.data,[]);
  const memoDisplay=new Set(Object.values(memoPriorModel).flat().flatMap(i=>i.hostPlantsDetailed||[]).map(r=>r.recordId));
  const memoExplicit=new Set(),memoArchived=new Set();
  for(const c of memo1.tables.hostplants.rows){
    assert.deepEqual(memoPriorMap.get(c.id),c.before,c.id);
    if(c.after){assert.deepEqual(currentRows.get(c.id),c.after,c.id);assert.ok(records.has(c.id),c.id);}else assert(!currentRows.has(c.id)&&!records.has(c.id));
    if(c.before.observation_type!=='')continue;
    assert.ok(memoDisplay.has(c.id)&&!corrected.has(c.id),c.id);
    if(c.after){assert.equal(c.after.observation_type,'文献');memoExplicit.add(c.id);}else memoArchived.add(c.id);
  }
  assert.deepEqual(memoExplicit,new Set(['hostplant-007252','hostplant-007254']));
  assert.deepEqual(memoArchived,new Set(['hostplant-007251']));
  const memoHistoricalCoverage=memoExplicit.size+memoArchived.size;
  const ecologyArchived = ecologyAudit.hosts.reviews.flatMap(review => review.rows)
    .filter(({ before, after }) => before && !before.observation_type && !after)
    .map(({ before }) => before.record_id).sort();
  assert.deepEqual(ecologyArchived, [
    'hostplant-005690', 'hostplant-006024', 'hostplant-006025', 'hostplant-006029',
    'hostplant-006030', 'hostplant-006031', 'hostplant-006032', 'hostplant-006033',
    'hostplant-006034', 'hostplant-006045', 'hostplant-006046', 'hostplant-006047',
    'hostplant-006048', 'hostplant-006049', 'hostplant-006053', 'hostplant-006082',
    'hostplant-006084', 'hostplant-006087', 'hostplant-006115', 'hostplant-006121',
    'hostplant-006168', 'hostplant-006180', 'hostplant-006181', 'hostplant-006196',
    'hostplant-006198', 'hostplant-006201', 'hostplant-006225', 'hostplant-006226',
    'hostplant-006227', 'hostplant-006228', 'hostplant-006229', 'hostplant-006239',
    'hostplant-006240', 'hostplant-006264', 'hostplant-006265', 'hostplant-006280',
    'hostplant-006313', 'hostplant-006315', 'hostplant-006316', 'hostplant-006317',
    'hostplant-006338', 'hostplant-006340', 'hostplant-901864', 'hostplant-901870',
    'hostplant-901871', 'hostplant-901872', 'hostplant-902141', 'hostplant-905981',
    'hostplant-906024', 'hostplant-911962', 'hostplant-913273', 'record-007815',
    'record-007816', 'record-007817', 'record-007818', 'record-007830',
    'record-007864', 'record-007936', 'record-007962', 'record-007994',
    'record-008015',
  ]);
  for (const id of ecologyArchived) assert.ok(!currentRows.has(id) && !records.has(id), id);
  const ecologyHistoricalRows = new Map(projectNext33PriorRows(hosts, 'hostplants', { strict: true }).map(r=>[r.record_id,r]));
  const ecologyExplicit = new Set();
  for (const { before, after } of ecologyAudit.hosts.reviews.flatMap(review => review.rows)) {
    if (!before || before.observation_type || !after?.observation_type) continue;
    const key = before.record_id;
    assert.deepEqual(ecologyHistoricalRows.get(key), after, key);
    assert.ok(records.has(key) && !corrected.has(key), key);
    ecologyExplicit.add(key);
  }
  assert.deepEqual(ecologyExplicit, new Set([
    'hostplant-005003', 'hostplant-005004', 'hostplant-005005', 'hostplant-005006',
    'hostplant-005007', 'hostplant-005403', 'hostplant-005404', 'hostplant-005405',
    'hostplant-005406', 'hostplant-005407', 'hostplant-005408', 'hostplant-005409',
    'hostplant-005410', 'hostplant-005411', 'hostplant-005412', 'hostplant-005687',
    'hostplant-005688', 'hostplant-005689', 'hostplant-006081', 'hostplant-006083',
    'hostplant-006085', 'hostplant-006086', 'hostplant-006088', 'hostplant-006157',
    'hostplant-006167', 'hostplant-006197', 'hostplant-006199', 'hostplant-006200',
    'hostplant-006266', 'hostplant-006267', 'hostplant-006268', 'hostplant-006281',
    'hostplant-006312', 'hostplant-006314', 'hostplant-006337', 'hostplant-006339',
    'hostplant-901771', 'hostplant-901773', 'hostplant-901802', 'hostplant-901803',
    'hostplant-901804', 'hostplant-901805', 'hostplant-901806', 'hostplant-901807',
    'hostplant-901808', 'hostplant-901814', 'hostplant-901815', 'hostplant-901816',
    'hostplant-901826', 'hostplant-901827', 'hostplant-901843', 'hostplant-901844',
    'hostplant-901845', 'hostplant-901846', 'hostplant-901847', 'hostplant-901848',
    'hostplant-901851', 'hostplant-901852', 'hostplant-901853', 'hostplant-901854',
    'hostplant-901855', 'hostplant-901856', 'hostplant-901857', 'hostplant-901858',
    'hostplant-901859', 'hostplant-901860', 'hostplant-901861', 'hostplant-901862',
    'hostplant-901875', 'hostplant-901877', 'hostplant-901878', 'hostplant-901884',
    'hostplant-901885', 'hostplant-901887', 'hostplant-901888', 'hostplant-901889',
    'hostplant-901890', 'hostplant-901891', 'hostplant-901892', 'hostplant-901893',
    'hostplant-901898', 'hostplant-901913', 'hostplant-901914', 'hostplant-901918',
    'hostplant-901919', 'hostplant-901920', 'hostplant-901954', 'hostplant-901955',
    'hostplant-901956', 'hostplant-901957', 'hostplant-901958', 'hostplant-901959',
    'hostplant-901960', 'hostplant-901961', 'hostplant-901962', 'hostplant-901963',
    'hostplant-901964', 'hostplant-901976', 'hostplant-901977', 'hostplant-901982',
    'hostplant-901983', 'hostplant-901984', 'hostplant-901986', 'hostplant-901991',
    'hostplant-901992', 'hostplant-901993', 'hostplant-901994', 'hostplant-901995',
    'hostplant-901998', 'hostplant-901999', 'hostplant-902000', 'hostplant-902001',
    'hostplant-902002', 'hostplant-902003', 'hostplant-902004', 'hostplant-902019',
    'hostplant-902020', 'hostplant-902021', 'hostplant-902022', 'hostplant-902023',
    'hostplant-902024', 'hostplant-902027', 'hostplant-902028', 'hostplant-902029',
    'hostplant-902033', 'hostplant-902034', 'hostplant-902054', 'hostplant-902055',
    'hostplant-902056', 'hostplant-902057', 'hostplant-902059', 'hostplant-902065',
    'hostplant-902066', 'hostplant-902067', 'hostplant-902075', 'hostplant-902076',
    'hostplant-902077', 'hostplant-902078', 'hostplant-902079', 'hostplant-902080',
    'hostplant-902097', 'hostplant-902098', 'hostplant-902099', 'hostplant-902111',
    'hostplant-902112', 'hostplant-902113', 'hostplant-902114', 'hostplant-902115',
    'hostplant-902116', 'hostplant-902120', 'hostplant-902121', 'hostplant-902122',
    'hostplant-902142', 'hostplant-902143', 'hostplant-902144', 'hostplant-902145',
    'hostplant-902146', 'hostplant-902147', 'hostplant-902148', 'hostplant-902153',
    'hostplant-902154', 'hostplant-902155', 'hostplant-902156', 'hostplant-902157',
    'hostplant-902161', 'hostplant-902162', 'hostplant-902164', 'hostplant-902165',
    'hostplant-902166', 'hostplant-905934', 'hostplant-906727', 'hostplant-913308',
    'hostplant-913359', 'hostplant-913413', 'record-007745', 'record-007872',
    'record-007895', 'record-007898', 'record-007904', 'record-007960',
    'record-007964', 'record-007967', 'record-007968', 'record-007969',
    'record-007971', 'record-007998', 'record-008001', 'record-008004',
    'record-008005', 'record-008006', 'record-008007', 'record-008013',
    'record-008014', 'record-008017', 'record-008018', 'record-008019',
    'record-008020', 'record-008032', 'record-008034', 'record-008035',
    'record-008036', 'record-008038', 'record-008039',
  ]));
  // 正規化で消えた旧行と、食草名の根拠を明示した旧行のみを区別して数える。
  const plantReview = readPlantNameAudit().records;
  const reviewedObservations = plantReview.filter(row =>
    row.original?.observation_type === '' && row.reviewed?.observation_type);
  assert.deepEqual(reviewedObservations.map(({ record_id, reviewed: r, printed_page }) =>
    [record_id, r.insect_id, r.plant_name, printed_page, r.observation_type]).sort(), [
    ['hostplant-004544', 'species-10046', 'ミカン類', '126', '文献'],
    ['hostplant-004545', 'species-10046', 'マツ類', '126', '文献'],
    ['hostplant-004704', 'species-10150', 'ヤマクワ', '167', '摂食未確認'],
    ['hostplant-006051', 'species-20327', 'ワレモコウ類', '212', '摂食未確認'],
    ['hostplant-006052', 'species-20327', 'ナガボノシロワレモコウ', '212', '摂食未確認'],
    ['hostplant-006055', 'species-20330', 'ナガボノシロワレモコウ', '212–213', '文献'],
    ['hostplant-006064', 'species-20332', 'オオバタチツボスミレ', '214', '文献'],
    ['hostplant-006066', 'species-20332', 'タチツボスミレ', '214', '文献'],
    ['hostplant-006106', 'species-20339', 'パンジー', '7-30', '文献'],
    ['hostplant-006107', 'species-20339', 'ビオラ', '7-30', '文献'],
    ['hostplant-006118', 'species-20343', 'ヤンバルアワブキ', '232', '文献'],
    ['hostplant-006158', 'species-20360', 'ホンモンジスゲ', '249', '文献'],
    ['hostplant-006159', 'species-20361', 'イワスゲ', '249', '文献'],
    ['hostplant-006160', 'species-20362', 'ダイセツイワスゲ', '250', '文献'],
    ['hostplant-006187', 'species-20370', 'ササ類', '258', '文献'],
    ['hostplant-901787', 'species-1012', 'ブドウ', '229', '文献'],
    ['hostplant-901794', 'species-1017', 'クルミ', '229', '文献'],
    ['hostplant-901795', 'species-1017', 'マタタビ', '229', '文献'],
    ['hostplant-902030', 'species-1603', 'オノエヤナギ', '338', '文献'],
    ['hostplant-902031', 'species-1603', 'エゾノキヌヤナギ', '338', '文献'],
    ['hostplant-902032', 'species-1603', 'ヤナギ類', '338', '文献'],
    ['hostplant-902082', 'species-1627', 'ニレ', '342', '文献'],
    ['hostplant-902084', 'species-1628', 'コナラ', '342', '文献'],
    ['hostplant-902085', 'species-1628', 'クヌギ', '342', '文献'],
    ['hostplant-902086', 'species-1628', 'リンゴ', '342', '文献'],
    ['hostplant-902087', 'species-1629', 'リンゴ', '342', '文献'],
    ['hostplant-902088', 'species-1629', 'ナシ', '342', '文献'],
    ['hostplant-902089', 'species-1631', 'ブナ科', '343', '文献'],
    ['hostplant-902090', 'species-1631', 'バラ科', '343', '文献'],
    ['hostplant-902091', 'species-1631', 'ヤナギ科', '343', '文献'],
    ['hostplant-902092', 'species-1631', 'ツバキ科', '343', '文献'],
    ['hostplant-907297', 'species-0063', 'シバヤナギ', '26', '文献'],
    ['hostplant-909193', 'species-10100', 'ミカン類', '143', '文献'],
    ['hostplant-913244', 'species-2224', 'キバナシャクナゲ', '248', '摂食未確認'],
    ['hostplant-913375', 'species-4485', 'オオムラサキ', '219', '野外（国内）'],
    ['record-7403', 'species-3744', 'カンバ', '54', '飼育'],
    ['record-7404', 'species-3744', 'クリ', '54', '飼育'],
    ['record-7405', 'species-3744', 'カシワ', '54', '飼育'],
    ['record-7406', 'species-3744', 'ヤマザクラ', '54', '飼育'],
    ['record-7407', 'species-3744', 'ズミ', '54', '飼育'],
    ['record-7454', 'species-3751', 'ポプラ', '57', '文献'],
    ['record-7508', 'species-3754', 'ポプラ', '59', '文献'],
  ]);
  for (const { record_id: id, reviewed } of reviewedObservations) {
    assert.equal(reviewed.reference, id.startsWith('record-') ? '日本の冬尺蛾'
      : reviewed.insect_id === 'species-20339' ? '令和4年度 河川水辺の国勢調査結果の概要（ダム湖版）7-30頁'
      : ['species-1012', 'species-1017', 'species-1603', 'species-1627', 'species-1628', 'species-1629', 'species-1631'].includes(reviewed.insect_id) ? '日本産蛾類標準図鑑3'
      : ['hostplant-004544', 'hostplant-004545', 'hostplant-004704', 'hostplant-909193'].includes(id) ? '日本産タマムシ大図鑑'
      : id === 'hostplant-907297' ? 'tinea-23-1-hirano-2014 p. 26'
      : id === 'hostplant-913244' ? 'ga-tsushin-141-p245-1 p. 248'
      : id === 'hostplant-913375' ? 'ga-tsushin-163-sugi-1991-sphinx p. 219' : '日本産蝶類標準図鑑');
    // This exact new collection-only successor retains the earlier source
    // audit's historical observation-coverage credit, not its former role.
    if (id === 'hostplant-913375') {
      const successor = readH913375();
      const historicRaw = projectH913375Raw('normalized_data/hostplants.csv',
        fs.readFileSync(new URL('../normalized_data/hostplants.csv', import.meta.url)), {strict:true});
      const prior = Papa.parse(historicRaw.toString('utf8'), {header:true, skipEmptyLines:true});
      assert.deepEqual(prior.errors, []);
      assert.deepEqual(prior.data.find(row=>row.record_id===id), reviewed);
      assert.deepEqual(successor.beforeRow, reviewed);
      assert.deepEqual(byId.get(id), successor.afterRow);
      assert.equal(records.get(id).observationType, '摂食未確認');
      assert.equal(getPlantRecordRole(records.get(id)), 'collection');
      assert.equal(getFoodWebPlantRole(records.get(id), records.get(id).name), null);
    } else assert.deepEqual(byId.get(id), reviewed);
    assert.ok(!corrected.has(id) && records.has(id), id);
    corrected.add(id);
  }
  const retiredPlantNames = plantReview.filter(
    row => row.original?.observation_type === '' && row.reviewed === null,
  );
  assert.deepEqual(retiredPlantNames.map(row => row.record_id).sort(), [
    'hostplant-004631', 'hostplant-005022', 'hostplant-006021', 'hostplant-006023',
    'hostplant-006036', 'hostplant-006037', 'hostplant-006056', 'hostplant-006057',
    'hostplant-006065', 'hostplant-006182',
    'hostplant-006183', 'hostplant-006186', 'hostplant-006194',
    'hostplant-006195', 'hostplant-905911', 'hostplant-907618', 'hostplant-907621',
    'hostplant-909345', 'hostplant-kamikiri-fukanoki-20260625-01',
  ]);
  for (const { record_id: id, original } of retiredPlantNames) {
    const sources = {
      'hostplant-004631': '日本産タマムシ大図鑑',
      'hostplant-905911': 'ga-tsushin-141-p245-1 p. 248',
      'hostplant-907618': 'Sato, Fu & Kawakami (2011)',
      'hostplant-907621': 'Hirano (2014)',
      'hostplant-909345': '日本の冬尺蛾',
      'hostplant-kamikiri-fukanoki-20260625-01': '日本産カミキリムシ',
    };
    assert.equal(original.reference, sources[id] ?? '日本産蝶類標準図鑑');
    assert.ok(!byId.has(id) && !records.has(id) && !corrected.has(id), id);
  }
  // Only these exact blank-condition rows retired or qualified after re-reading 白水（2006）
  // count towards historical coverage. No new literature rows can stand in for missing originals.
  const larvae = JSON.parse(fs.readFileSync(new URL('../data/source_audits/shirozu-hara-1960-1962.json', import.meta.url), 'utf8'));
  const changes = larvae.tables.hostplants.corrections.filter(c => !c.evidence);
  const followup = larvae.tables.hostplants.corrections.filter(c => c.evidence);
  const additionalBlanks = followup.filter(c => !c.before.observation_type);
  assert.deepEqual(additionalBlanks.map(c => c.before.record_id), [
    '004791', '004808', '004840', '004841', '004850', '005204', '005205', '005206', '005285',
    '005286', '005287', '005348', '005366', '005387', '005388', '005389', '005870', '005871',
    '006061', '006062', '006063', '006067', '006068', '006069', '006070', '006072', '006073',
    '006074', '006076', '006077', '006078', '006079', '006080', '006091', '006102', '006103',
    '006104', '006105', '006129', '006130', '006133', '006139', '006141', '006145', '006162',
    '006163', '006164', '006165', '006170', '006172', '006173', '006175', '006176', '006190',
    '006191', '006205', '006208', '006210', '006218', '006219', '006221', '006223', '006230',
    '006231', '006284', '006287', '006289', '006296', '006297', '006300', '006321', '006322',
    '006323', '006331', '006334', '006336', '006347',
  ].map(s => 'hostplant-' + s));
  assert.equal(followup.length, 126);
  const restoration = readH006170Restoration();
  const history = Papa.parse(projectH006170Raw('normalized_data/hostplants.csv',
    fs.readFileSync(new URL('../normalized_data/hostplants.csv', import.meta.url)), {strict:true}).toString(),
  {header:true,skipEmptyLines:true});
  assert.deepEqual(history.errors, []);
  const historicalIds = new Set(history.data.map(r => r.record_id));
  assert.equal(additionalBlanks.filter(c => c.before.record_id === restoration.row.record_id).length, 1);
  for (const c of followup) {
    const id = c.before.record_id;
    assert.ok(c.evidence && c.printed_page && c.pdf_page);
    assert.equal(c.before.reference, '日本産蝶類標準図鑑');
    if (!c.before.observation_type) assert.ok(!corrected.has(id) && !ecologyExplicit.has(id));
    if (c.decision === 'withdraw') {
      assert.ok(!historicalIds.has(id), id);
      if (id === restoration.row.record_id) {
        // Keep the old withdrawal and its single historical coverage credit.
        // The exact successor is a source-supported nonfeeding association.
        assert.deepEqual(c, restoration.oldWithdrawal);
        assert.deepEqual(byId.get(id), restoration.row, id);
        assert.ok(records.has(id) && !corrected.has(id), id);
        const record = records.get(id);
        assert.equal(record.observationType, '摂食未確認');
        assert.equal(getPlantRecordRole(record), 'collection');
        assert.equal(getFoodWebPlantRole(record, record.name), null);
      } else {
        assert.ok(!byId.has(id) && !records.has(id), id);
      }
    } else {
      assert.equal(c.decision, 'include');
      assert.deepEqual(byId.get(id), c.approved_content);
      assert.ok(['産卵植物', '摂食未確認', '飼育'].includes(c.approved_content.observation_type));
      assert.equal(records.get(id).observationType, c.approved_content.observation_type);
    }
  }
  assert.deepEqual(changes.map(c => c.before.record_id), [
    'hostplant-005443', 'hostplant-005447', 'hostplant-005448', 'hostplant-005449',
    'hostplant-005450', 'hostplant-005875', 'hostplant-005908', 'hostplant-005909',
    'hostplant-005928', 'hostplant-005929', 'hostplant-005930', 'hostplant-005931',
    'hostplant-006122', 'hostplant-006123', 'hostplant-006124',
    'hostplant-006135', 'hostplant-006136', 'hostplant-006137', 'hostplant-006146',
    'hostplant-006147', 'hostplant-006148', 'hostplant-006202', 'hostplant-006238',
    'hostplant-006301', 'hostplant-006302', 'hostplant-006304',
  ]);
  for (const change of changes) {
    const id = change.before.record_id;
    assert.equal(change.before.observation_type, '');
    assert.equal(change.before.reference, '日本産蝶類標準図鑑');
    assert.ok(!corrected.has(id));
    if (['97', '168', '181'].includes(change.item)) {
      assert.deepEqual(byId.get(id), change.approved_content);
      assert.equal(records.get(id).observationType, '摂食未確認');
    } else {
      assert.equal(change.decision, 'withdraw');
      assert.ok(!byId.has(id) && !records.has(id));
    }
  }
  const covered = blanks + corrected.size + archivedBlankCount + supersededHistoricCorrectionCount
    + hhbHistoricalCoverage + memoHistoricalCoverage + ecologyExplicit.size + ecologyArchived.length
    + retiredPlantNames.length + changes.length + additionalBlanks.length;
  assert.ok(covered > 3000, `expected full source coverage, got ${covered}`);
  const adeku = records.get('hostplant-004439');
  assert.equal(adeku?.observationType, '');
  assert.equal(adeku?.plantPart, '');
  assert.equal(adeku?.lifeStage, '');
  assert.equal(isFlowerVisitRecord(adeku), false);

  const hamabou = records.get('hostplant-004440');
  assert.equal(hamabou?.observationType, '野外（国内）');
  assert.equal(hamabou?.plantPart, '花弁');
  assert.equal(hamabou?.lifeStage, '成虫');
  assert.equal(isFlowerVisitRecord(hamabou), false);
});

test('legacy format fallbacks preserve uncertainty too', () => {
  const records = [parseIntegratedHostPlants({ 主要食草1: 'アデク' })[0],
    convertLegacyToIntegratedFormat([{ hostPlants: ['アデク'] }])[0].hostPlantsDetailed[0]];
  records.forEach((row) => {
    assert.equal(row.observationType, '');
    assert.equal(row.lifeStage, '');
    assert.equal(row.plantPart, '');
  });
});

test('an absent observation category is displayed as unknown', () => {
  assert.equal(getObservationTypePresentation('').label, '不明');
  assert.equal(getObservationTypePresentation('', true).label, 'Unknown');
});

test('unknown flower use stays in host relationships instead of disappearing from list cards', () => {
  const insect = { hostPlantsDetailed: [normalizeHostRecord({ plant_name: 'ガマズミ', plant_part: '花' })] };
  const display = buildPlantDisplayData(insect);
  assert.ok(JSON.stringify(display).includes('ガマズミ'));
});

test('November literature records match the approved page evidence and stay distinct on display', () => {
  const audit = readCsv('../data/source_audits/japanese-moth-host-literature-2026-11-24.csv');
  const insects = readCsv('../normalized_data/insects.csv');
  const hosts = readCsv('../normalized_data/hostplants.csv');
  const preyPrior = projectToPriorPrey11(beforeSakabeConsolidation(hosts));
  const hostsById = new Map(hosts.map((row) => [row.record_id, row]));
  const originalCollection = preyPrior.find(row => row.record_id === 'hostplant-913230');
  const insectsById = new Map(insects.map((row) => [row.insect_id, row]));
  const approvedHosts = audit.filter((row) => row.decision === 'include' && row.entity.startsWith('host_'));
  const bibliographyKeys = new Set(bibliography.map((entry) => entry.key));
  assert.ok(approvedHosts.length > 0);
  for (const entry of audit.filter((row) => row.decision === 'include')) {
    assert.ok(entry.pdf_page && entry.printed_page, entry.record_id);
    assert.match(entry.source_pdf_sha256 || entry.source_page_sha256, /^[a-f0-9]{64}$/);
    assert.ok(getSourceLink(entry.reference), entry.reference);
    assert.ok(bibliographyKeys.has(entry.bibliography_key), entry.bibliography_key);
    const insect = insectsById.get(entry.insect_id);
    assert.equal(insect.japanese_name, entry.insect_name, entry.record_id);
    const provisional = /^(.+?\s+sp\.\s+\d+) of .+, \d{4}$/.exec(entry.scientific_name);
    const scientificName=entry.insect_id==='species-23155'
      ? projectNominal2Successor(insect,entry.insect_id,entry.scientific_name)
      : insect.scientific_name;
    assert.equal(scientificName, provisional?.[1] || entry.scientific_name, entry.record_id);
    if (provisional) {
      assert.ok(insect.notes.includes('文献での暫定表記は「' + entry.scientific_name + '」。'), entry.record_id);
    }
  }
  for (const entry of approvedHosts) {
    // Only the original Matsui row has a later, fully sealed source correction.
    const row = entry.record_id === 'hostplant-913230' ? originalCollection : hostsById.get(entry.record_id);
    for (const field of ['insect_id', 'plant_name', 'plant_family', 'observation_type', 'plant_part', 'life_stage', 'reference']) {
      if (entry.record_id === 'host-literature-20261124-018' && field === 'observation_type') {
        assert.equal(entry[field], '野外（国内）', entry.record_id + ': sealed');
        assert.equal(row[field], '産卵植物', entry.record_id + ': successor');
        continue;
      }
      assert.equal(row[field], entry[field], `${entry.record_id}: ${field}`);
    }
    assert.equal(row.notes, entry.approved_note, entry.record_id);
  }
  assert.equal(hosts.filter((row) => row.record_id.startsWith('host-literature-20261124-')).length,
    approvedHosts.filter((row) => row.entity === 'host_add').length);

  const { moths } = convertNormalizedDataToStandardFormat(insects, hosts, []);
  const moth = moths.find((item) => item.name === 'サザナミノメイガ');
  const sasa = moth.hostPlantsDetailed.filter((row) => row.name === 'ネザサ類');
  const evidence = groupObservationEvidence(sasa);
  assert.deepEqual(evidence.map((group) => group.presentation.category), ['field', 'reared']);
  assert.ok(evidence.every((group) => group.records.length === 1 && group.records[0].reference === '松井ら (2023)'));
});


test('Eumetriochroa araliella の原記載にある Evodiopanax innovans はウコギ科のタカノツメ', () => {
  const insects = readCsv('../normalized_data/insects.csv');
  const species = insects.find((row) => row.genus === 'Eumetriochroa' && row.species === 'araliella');
  assert.ok(species);
  const records = readCsv('../normalized_data/hostplants.csv');
  const host = records.find((row) => row.insect_id === species.insect_id && row.notes.includes('Evodiopanax innovans'));
  assert.equal(host?.plant_name, 'タカノツメ');
  assert.equal(host?.plant_family, 'ウコギ科');
  assert.equal(normalizeHostRecord(host).name, 'タカノツメ');
  assert.equal(normalizeHostRecord({ plant_name: 'タカノツメ', plant_family: 'ナス科' }).name, 'トウガラシ');
  assert.equal(normalizeHostRecord({ plant_name: 'タカノツメ' }).name, 'タカノツメ');
});
