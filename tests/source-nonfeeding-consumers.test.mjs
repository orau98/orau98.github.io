import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Papa from 'papaparse';
import { normalizeHostRecord } from '../src/utils/hostRecord.js';
import { convertNormalizedDataToStandardFormat } from '../src/utils/normalizedDataParser.js';
import { getExactSourceNonfeedingOwner, isSourceNonfeedingEvidence } from '../src/utils/sourceNonfeedingEvidence.js';
import { toDetailRecord, toCatalogRecord } from '../scripts/lib/dataLiteRecords.mjs';
import { getQuizHostPlantRecords, buildQuizQuestions, QUIZ_MODES } from '../src/utils/quiz.js';
import { buildInsectStructuredData } from '../src/utils/speciesStructuredData.js';

const csv = file => {
  const parsed = Papa.parse(fs.readFileSync(new URL('../normalized_data/' + file + '.csv', import.meta.url), 'utf8'), {header:true,skipEmptyLines:true});
  assert.deepEqual(parsed.errors, []);
  return parsed.data;
};
const owner = 'species-0910';
const ids = ['hostplant-000461', 'hostplant-000462', 'hostplant-901814', 'hostplant-901815', 'hostplant-901816'];
const I = csv('insects').filter(r => r.insect_id === owner);
const H = csv('hostplants').filter(r => r.insect_id === owner);
assert.equal(I.length, 1);
assert.deepEqual(H.map(r => r.record_id), ids);
const records = H.map(row => normalizeHostRecord(row, getExactSourceNonfeedingOwner(I)));
const parse = h => {
  const candidates = Object.values(convertNormalizedDataToStandardFormat(I,h,[])).flat();
  assert.equal(candidates.length,1);
  assert.equal(candidates[0].id,owner);
  return candidates[0];
};
const trueHost = {...H[2],record_id:'source-nonfeeding-test-independent-feed',reference:'Independent feeding fixture',plant_part:'葉',notes:'幼虫が葉を摂食した'};
const cleanNames = schema => (schema.hasEcologicalInteraction || []).map(x => x.participantOrganism.name);
const hostCount = schema => schema.additionalProperty.find(p => p.name === '食草数').value;

test('exact H0910 five source nonfeeding rows excluded from quiz and structured feeding claims; legacy fallback cannot revive detailed rows', () => {
  assert.equal(records.length,5);
  assert.ok(records.every(isSourceNonfeedingEvidence));
  const subject = parse(H), detail=toDetailRecord(subject), catalog=toCatalogRecord(subject);
  // All source records remain inspectable in detail, even though no feeding is proved.
  assert.deepEqual(detail.hostPlantsDetailed.map(r => r.recordId),ids);
  assert.ok(detail.hostPlantsDetailed.every(isSourceNonfeedingEvidence));
  assert.deepEqual(detail.hostPlants,[]);
  assert.deepEqual(catalog.hostPlants,[]);
  const staleNames=H.map(r => r.plant_name);
  for (const target of [detail, {...detail,hostPlants:staleNames}, {...detail,hostPlants:staleNames.join('、')}, catalog]) {
    assert.deepEqual(getQuizHostPlantRecords(target),[]);
    const schema=buildInsectStructuredData(target);
    assert.equal(hostCount(schema),0);
    assert.deepEqual(cleanNames(schema),[]);
    for(const name of staleNames) assert.ok(!schema.description.includes(name));
  }
});

test('same-name independent feeding remains eligible, while unrelated existing true substrate behavior unchanged', () => {
  const subject=parse([...H,trueHost]),detail=toDetailRecord(subject),catalog=toCatalogRecord(subject);
  assert.equal(detail.hostPlantsDetailed.length,6);
  assert.ok(!isSourceNonfeedingEvidence(normalizeHostRecord(trueHost)));
  assert.deepEqual(getQuizHostPlantRecords(detail).map(r=>r.name),['コナラ']);
  for (const target of [detail,catalog]) {
    const schema=buildInsectStructuredData(target);
    assert.equal(hostCount(schema),1);
    assert.deepEqual(cleanNames(schema),['コナラ（ブナ科）']);
  }
  // Not a global exclusion for fungus/deadwood/substrate labels. This synthetic
  // control preserves the existing downstream behavior of unmarked evidence.
  const independentSubstrate=normalizeHostRecord({...H[0],record_id:'source-nonfeeding-test-unrelated-substrate',insect_id:'species-control',reference:'Independent substrate fixture'});
  assert.equal(independentSubstrate.resourceType,'substrate');
  assert.ok(!isSourceNonfeedingEvidence(independentSubstrate));
  const control={...detail,id:'species-control',hostPlantsDetailed:[independentSubstrate]};
  assert.deepEqual(getQuizHostPlantRecords(control).map(r=>r.name),[independentSubstrate.name]);
  assert.deepEqual(cleanNames(buildInsectStructuredData(control)),[independentSubstrate.name]);
});

test('both quiz directions exclude H0910 from feeding question bases, correct answers and explanations', () => {
  const target=toDetailRecord(parse(H));
  const controls=['クヌギ','クリ','カシ','カエデ','サクラ'].map((name,index)=>({
    id:'fixture-insect-'+index,type:'moth',name:'Fixture '+index,scientificName:'Testus fixture'+index,
    hostPlantsDetailed:[{name,lifeStage:'幼虫',plantPart:'葉',reference:'Fixture'}],
  }));
  for(const mode of Object.values(QUIZ_MODES)) {
    const questions=buildQuizQuestions({moths:[target,...controls],mode,seed:'source-nonfeeding-'+mode,questionCount:10});
    assert.ok(questions.length>0);
    for(const q of questions) {
      assert.notEqual(q.prompt.insectId,owner);
      assert.notEqual(q.explanation.insect.id,owner);
      assert.ok(!q.options.some(o=>o.insectId===owner));
      assert.ok(!q.explanation.sourceRecords.some(isSourceNonfeedingEvidence));
    }
  }
});
