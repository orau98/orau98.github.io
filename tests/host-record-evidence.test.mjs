import {bButterfly12Fixture,projectBButterfly12PriorCsv} from './helpers/b-butterfly12-successor.mjs';
import {hirano2014Leaf6Fixture} from './helpers/hirano2014-leaf6-successor.mjs';
import {hostRole13Fixture} from './helpers/host-role13-successor.mjs';
import {butterflyPlant6Fixture} from './helpers/butterfly-plant6-successor.mjs';
import {sugiSauris5Fixture} from './helpers/sugi-sauris5-successor.mjs';
import {chuho156Fixture} from './helpers/chuho156-h685-successor.mjs';
import {jhj154MyricaFixture} from './helpers/jhj154-myrica-successor.mjs';
import {jhj154Fixture} from './helpers/jhj154-erratum-successor.mjs';
import {butterfly27Fixture} from './helpers/butterfly27-single-successor.mjs';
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
import { isFlowerVisitRecord } from '../src/utils/flowerVisitPlants.js';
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
    assert.deepEqual(projectJhj16Predecessor(currentRows.get(c.id)),c.before,c.id);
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
  const butterfly27BlankIds=new Set();
  for(const z of butterfly27Fixture.rows){
    const id=z.before.record_id;
    if(z.independent_status==='hold'){assert.deepEqual(currentRows.get(id),z.before,id);continue}
    assert.deepEqual(currentRows.get(id),z.after,id);
    if(z.changedFields.includes('observation_type')){
      assert.equal(z.before.observation_type,'',id);assert.equal(z.after.observation_type,'野外（国内）',id);
      assert.ok(records.has(id)&&!corrected.has(id),id);corrected.add(id);butterfly27BlankIds.add(id);
    }
  }
  assert.deepEqual(butterfly27BlankIds,new Set(['hostplant-005324','hostplant-005332','hostplant-005360','hostplant-005361','hostplant-006290','hostplant-006335','hostplant-005421','hostplant-006211','hostplant-006212','hostplant-006214','hostplant-006215','hostplant-005165']));
  assert.ok(corrected.size<=187,'bounded prior plus twelve individually verified butterfly observations');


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
  const erratumArchived=jhj154Fixture.archived[0].retired;
  const erratumChanged=jhj154Fixture.changed[0];
  assert.equal(erratumArchived.observation_type,'');
  assert.equal(erratumChanged.before.observation_type,'');
  assert.ok(!records.has(erratumArchived.record_id)&&!byId.has(erratumArchived.record_id));
  assert.equal(erratumChanged.after.observation_type,'野外（国内）');
  assert.deepEqual(byId.get(erratumChanged.after.record_id),erratumChanged.after);
  assert.ok(records.has(erratumChanged.after.record_id)&&!corrected.has(erratumChanged.after.record_id));
  corrected.add(erratumChanged.after.record_id);
  const myricaArchived=jhj154MyricaFixture.archived[0].retired;const myricaChanged=jhj154MyricaFixture.changed[0];
  assert.equal(myricaArchived.observation_type,'');assert.ok(!records.has(myricaArchived.record_id)&&!byId.has(myricaArchived.record_id));assert.deepEqual(byId.get(myricaChanged.after.record_id),myricaChanged.after);assert.ok(records.has(myricaChanged.after.record_id));
  // Two exact Chuho156 source reattributions preserve the historical blank
  // coverage while replacing unknown citation scope with literature evidence.
  const chuhoBlankIds=new Set();
  for(const z of chuho156Fixture.changed){
    assert.deepEqual(currentRows.get(z.after.record_id),z.after);
    if(!z.before.observation_type&&z.after.observation_type){
      assert.equal(z.after.observation_type,'文献');
      assert.ok(records.has(z.after.record_id)&&!corrected.has(z.after.record_id));
      corrected.add(z.after.record_id);chuhoBlankIds.add(z.after.record_id);
    }
  }
  assert.deepEqual(chuhoBlankIds,new Set(['hostplant-007267','hostplant-007268']));
  const saurisBlankIds=new Set();
  for(const z of sugiSauris5Fixture.hostplants.changes){
    const id=z.before.record_id;
    const {__recordIndex,...actual}=currentRows.get(id);
    assert.deepEqual(actual,z.after,id);
    assert.equal(z.before.observation_type,'',id);
    assert.ok(z.after.observation_type&&records.has(id)&&!corrected.has(id),id);
    corrected.add(id);saurisBlankIds.add(id);
  }
  assert.deepEqual(saurisBlankIds,new Set(['hostplant-907301','hostplant-907622','hostplant-907302','hostplant-907623']));
  const role13BlankIds=new Set();
  for(const z of hostRole13Fixture.changes){
    const id=z.before.record_id;
    const {__recordIndex,...actual}=currentRows.get(id);
    assert.deepEqual(actual,z.after,id);
    if(!z.before.observation_type&&z.after.observation_type){
      assert.ok(records.has(id)&&!corrected.has(id),id);
      corrected.add(id);role13BlankIds.add(id);
    }
  }
  assert.deepEqual(role13BlankIds,new Set(['hostplant-913379','hostplant-913380','hostplant-913381','hostplant-906713','hostplant-907287','hostplant-909879']));
  const aliasBlankIds=new Set();
  for(const z of butterflyPlant6Fixture.archived){
    assert.equal(z.retired.observation_type,'');
    assert(!records.has(z.retired.record_id)&&!byId.has(z.retired.record_id));
    const {__recordIndex,...actual}=currentRows.get(z.retained.record_id);
    assert.deepEqual(actual,z.retained);
    assert.ok(records.has(z.retained.record_id));
    aliasBlankIds.add(z.retired.record_id);
  }
  assert.deepEqual(aliasBlankIds,new Set(['hostplant-006139','hostplant-006209','hostplant-909156']));
  // Nine exact original-image Coleophora records resolve blank observation
  // categories as literature reports, not inferred wild feeding events.
  const coleoRole9=JSON.parse(fs.readFileSync(new URL('../data/source_audits/standard-III-coleo-role9-original-2026-12-24.json',import.meta.url),'utf8'));
  const coleoRole9BlankIds=new Set();
  for(const z of coleoRole9.changes){
    const id=z.before.record_id;
    const {__recordIndex,...actual}=currentRows.get(id);
    assert.deepEqual(actual,z.after,id);
    assert.equal(z.before.observation_type,'',id);
    assert.equal(z.after.observation_type,'文献',id);
    assert.ok(records.has(id)&&!corrected.has(id),id);
    corrected.add(id);coleoRole9BlankIds.add(id);
  }
  assert.deepEqual(coleoRole9BlankIds,new Set(['hostplant-901903','hostplant-901904','hostplant-901905','hostplant-901906','hostplant-901915','hostplant-901916','hostplant-901917','hostplant-901948','hostplant-901949']));
  const hiranoBlankIds=new Set();
  for(const z of hirano2014Leaf6Fixture.changes){
    const id=z.before.record_id;
    const {__recordIndex,...actual}=currentRows.get(id);
    assert.deepEqual(actual,z.after,id);
    assert.equal(z.before.observation_type,'',id);
    assert.equal(z.after.observation_type,'野外（国内）',id);
    assert.ok(records.has(id)&&!corrected.has(id),id);
    corrected.add(id);hiranoBlankIds.add(id);
  }
  assert.deepEqual(hiranoBlankIds,new Set(['hostplant-907293','hostplant-907294','hostplant-907295','hostplant-907296','hostplant-907297','hostplant-907620']));
  // Exact source-adjacency archives preserve historical unknown-observation coverage.
  const butterflyPrior = projectBButterfly12PriorCsv(fs.readFileSync(new URL('../normalized_data/hostplants.csv',import.meta.url)));
  const butterflyPriorRows = new Map(Papa.parse(butterflyPrior,{header:true,skipEmptyLines:true}).data.map(row=>[row.record_id,row]));
  const butterflySourceBlankIds = new Set();
  for (const z of bButterfly12Fixture.archive) {
    const id=z.before.record_id;
    assert.deepEqual(butterflyPriorRows.get(id),z.before,id);
    assert.equal(z.before.observation_type,'',id);
    assert.ok(!records.has(id)&&!byId.has(id)&&!corrected.has(id)&&!aliasBlankIds.has(id),id);
    butterflySourceBlankIds.add(id);
  }
  assert.equal(butterflySourceBlankIds.size,12);
  const archivedBlankCount=archived.changes.length+2+aliasBlankIds.size+butterflySourceBlankIds.size;
  assert.ok(blanks + corrected.size + archivedBlankCount > 3000, `expected full source coverage, got ${blanks} + ${corrected.size} verified corrections + ${archivedBlankCount} archived duplicates`);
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
  const preyPrior = projectToPriorPrey11(hosts);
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
