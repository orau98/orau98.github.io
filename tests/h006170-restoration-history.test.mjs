import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import Papa from 'papaparse';
import {
  projectH324H056Raw, readH006170Restoration, projectH006170Raw, projectH006170Rows, verifyH006170State,
  projectShirozuWordingRaw, projectShirozuWordingRows, readShirozuWording,
  readButterflyLarvaeAudit, readH630Part, currentH630Part, beforeButterflyLarvaeRaw,
  beforeButterflyLarvaeRows, checkButterflyLarvae,
} from '../scripts/lib/shirozuHara.mjs';
import {readThreeSourceRole, projectThreeSourceRoleRaw, projectThreeSourceRoleRows} from '../scripts/lib/threeSourceRoleHistory.mjs';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {getFoodWebPlantRole} from '../src/utils/foodWebRelations.js';
import {getPublicHostPlantEvidenceNotes} from '../src/utils/publicHostPlantNotes.js';
import {getSourceLink} from '../src/utils/sourceLinks.js';
import {getInsectSeasonMonths, getInsectSeasonText, parseInsectDetailSeason} from '../src/utils/insectDetailNotes.js';
import {normalizePlantKey} from '../src/utils/plantNameUtils.js';
import {classifyPlantInsects, collectPlantRelationMembers} from '../src/utils/plantInsectRelations.js';
import {buildInsectPath} from '../src/utils/insectSlug.js';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const read = file => projectH324H056Raw(file,fs.readFileSync(new URL('../' + file, import.meta.url)));
const parse = bytes => {
  const result = Papa.parse(bytes.toString(), {header:true, skipEmptyLines:true});
  assert.deepEqual(result.errors, []);
  return result.data;
};
const H = 'normalized_data/hostplants.csv', P = 'public/hostplants.csv', strict = {strict:true};
const f = readH006170Restoration(), current = read(H), before = projectH006170Raw(H, current, strict);
const liveRows = parse(current), priorRows = parse(before);

test('one restored nonfeeding row is an exact tail successor; historical ledger and all exact guards remain sealed', () => {
  assert.equal(verifyH006170State(read), 'after');
  assert.equal(f.beforeRows, 22304);
  assert.equal(f.afterRows, 22305);
  assert.equal(liveRows.length, f.afterRows);
  assert.equal(before.toString().match(/\r\n/g).length, f.beforeCRLF);
  assert.equal(current.toString().match(/\r\n/g).length, f.afterCRLF);
  assert.equal(sha(current), f.afterSHA);
  assert.equal(sha(before), f.beforeSHA);
  assert.deepEqual(current, Buffer.concat([before, Buffer.from(f.rawAppendLine)]));
  assert.deepEqual(read(P), current);
  assert.deepEqual(projectH006170Raw(P, read(P), strict), before);
  assert.equal(projectH006170Raw(H, current.toString(), strict), before.toString());
  assert.deepEqual(projectH006170Raw(H, before, strict), before);
  assert.deepEqual(projectH006170Rows(liveRows, 'hostplants', strict), priorRows);
  assert.deepEqual(projectH006170Rows(priorRows, 'hostplants', strict), priorRows);
  assert.equal(priorRows.at(-1).record_id, f.lastBeforeID);
  assert.deepEqual(liveRows.at(-1), f.row);
  assert.equal(liveRows.filter(r => r.record_id === f.row.record_id).length, 1);
  assert.equal(priorRows.filter(r => r.record_id === f.row.record_id ||
    r.insect_id === f.row.insect_id && r.plant_name === f.row.plant_name).length, 0);
  assert.equal(new Set(liveRows.map(r => r.record_id)).size, liveRows.length);

  assert.equal(readButterflyLarvaeAudit().tables.hostplants.corrections
    .find(c => c.before.record_id === f.row.record_id).decision, 'withdraw');
  const wording = readShirozuWording().tables.hostplants;
  const h630 = currentH630Part(), hist = readButterflyLarvaeAudit().tables.hostplants;
  assert.equal(h630.rowCount, 22304);
  assert.equal(readH630Part().rowCount, 22351);
  const wordBefore = projectShirozuWordingRaw(H, current, strict);
  assert.equal(sha(wordBefore), wording.beforeSHA);
  assert.deepEqual(projectShirozuWordingRows(liveRows, 'hostplants', strict), parse(wordBefore));
  assert.deepEqual(projectShirozuWordingRaw(H, before, strict), wordBefore);
  assert.deepEqual(parse(wordBefore).find(r => r.record_id === h630.after.record_id), h630.after);
  const old = beforeButterflyLarvaeRaw(H, current, strict);
  assert.equal(sha(old), hist.before_sha256);
  assert.deepEqual(beforeButterflyLarvaeRows(liveRows, 'hostplants', strict), parse(old));
  assert.deepEqual(beforeButterflyLarvaeRaw(P, read(P), strict), old);
  const older = projectThreeSourceRoleRaw(H, current, strict);
  assert.equal(sha(older), readThreeSourceRole().beforeSHA);
  assert.deepEqual(projectThreeSourceRoleRows(liveRows, 'hostplants', strict), parse(older));
  assert.deepEqual(checkButterflyLarvae(), []);
  assert.deepEqual(checkButterflyLarvae(true), []);
  assert.deepEqual(read(H), current);
  assert.deepEqual(read(P), current);
});

test('wrong role, source, stage, note, order, duplicate, CRLF and mixed states fail closed', () => {
  const badRows = [
    liveRows.slice(1), [...liveRows, f.row], [...liveRows].reverse(),
    [f.row, ...priorRows],
    [...priorRows, {...f.row, observation_type:'文献'}],
    [...priorRows, {...f.row, notes:'摂食を確認'}],
    [...priorRows, {...f.row, life_stage:'成虫'}],
    [...priorRows, {...f.row, reference:'改変'}],
    [...priorRows, {...f.row, plant_part:'葉'}],
    [{...liveRows[0], notes:'改変'}, ...liveRows.slice(1)],
    [...priorRows, {...f.row, record_id:'duplicate-owner-plant'}],
  ];
  const badRaw = [
    Buffer.concat([current, Buffer.from('\n')]), current.subarray(0,-1),
    Buffer.concat([current, Buffer.from(f.rawAppendLine)]),
    Buffer.from(current.toString().replace(f.rawAppendLine, f.rawAppendLine.replace('摂食未確認', '文献'))),
    Buffer.from(current.toString().replace(f.rawAppendLine, f.rawAppendLine.replace('幼虫を発見', '摂食を確認'))),
    Buffer.from(current.toString().replace(f.rawAppendLine, f.rawAppendLine.replace('幼虫,日本産蝶類標準図鑑', '成虫,日本産蝶類標準図鑑'))),
    Buffer.from(current.toString().replace(f.rawAppendLine, f.rawAppendLine.replace('日本産蝶類標準図鑑,', '改変,'))),
    Buffer.from(current.toString().replace(f.rawAppendLine, f.rawAppendLine.replace(',,幼虫', ',葉,幼虫'))),
    Buffer.from(current.toString().replace(f.rawAppendLine, f.rawAppendLine.replace(f.row.record_id,'duplicate-owner-plant'))),
    Buffer.from(current.toString().replace('\r\n','\n')),
    Buffer.from(current.toString().replace('species-','species-tamper-')),
  ];
  for (const bad of badRows) {
    assert.throws(() => projectH006170Rows(bad,'hostplants',strict));
    assert.throws(() => beforeButterflyLarvaeRows(bad,'hostplants',strict));
    assert.equal(projectH006170Rows(bad,'hostplants'),bad);
  }
  for (const bad of badRaw) {
    assert.throws(() => projectH006170Raw(H,bad,strict));
    assert.throws(() => beforeButterflyLarvaeRaw(H,bad,strict));
    assert.equal(projectH006170Raw(H,bad),bad);
  }
  const previousRead = file => [H,P].includes(file) ? before : read(file);
  assert.equal(verifyH006170State(previousRead,{requireAfter:false}), 'before');
  assert.throws(() => verifyH006170State(previousRead));
  assert.throws(() => verifyH006170State(file => file === P ? before : read(file)));
  assert.throws(() => verifyH006170State(file => [H,P].includes(file) ? badRaw[0] : read(file)));
  assert.throws(() => verifyH006170State(file => /general_notes\.csv$/.test(file) ?
    projectShirozuWordingRaw(file,read(file),strict) : read(file)));
  const d = fs.mkdtempSync(path.join(os.tmpdir(),'h006170-seal-'));
  try {
    const name='data/source_audits/h006170-nonfeeding-restoration-2026-12-29.json';
    const file=path.join(d,name);fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,Buffer.concat([read(name),Buffer.from('\n')]));
    assert.throws(() => readH006170Restoration(d), /sealed restoration fixture/);
  } finally { fs.rmSync(d,{recursive:true,force:true}); }
});

test('all insect owners, routes, host/food-web roles and calendar/旬 remain invariant; reverse adds one collection-only owner', () => {
  const insects = parse(read('normalized_data/insects.csv')), notes = parse(read('normalized_data/general_notes.csv'));
  const convert = rows => Object.values(convertNormalizedDataToStandardFormat(insects,rows,notes)).flat();
  const a = convert(priorRows), b = convert(liveRows);
  assert.equal(a.length,10069); assert.equal(b.length,10069);
  const roles = insect => (insect.hostPlantsDetailed || []).map(r=>[r.recordId,r.name,getPlantRecordRole(r),getFoodWebPlantRole(r,r.name)]);
  let roleCount = 0;
  for (let i=0;i<a.length;i++) {
    const old=a[i], next=b[i];
    assert.equal(old.id,next.id);
    assert.equal(buildInsectPath(old,'ja'),buildInsectPath(next,'ja'));
    assert.equal(buildInsectPath(old,'en'),buildInsectPath(next,'en'));
    assert.deepEqual(getInsectSeasonMonths(old),getInsectSeasonMonths(next));
    assert.equal(getInsectSeasonText(old),getInsectSeasonText(next));
    assert.deepEqual(parseInsectDetailSeason([getInsectSeasonText(old)]),parseInsectDetailSeason([getInsectSeasonText(next)]));
    assert.deepEqual(old.hostPlants,next.hostPlants);
    const oldRoles=roles(old), newRoles=roles(next); roleCount+=oldRoles.length;
    if (old.id!==f.row.insect_id) {
      assert.deepEqual(old,next);
      assert.deepEqual(oldRoles,newRoles);
      continue;
    }
    const fields=Object.keys(old).filter(k=>JSON.stringify(old[k])!==JSON.stringify(next[k]));
    assert.deepEqual(fields,['hostPlantsDetailed']);
    assert.deepEqual(next.hostPlantsDetailed.slice(0,-1),old.hostPlantsDetailed);
    assert.deepEqual(newRoles.slice(0,-1),oldRoles);
    const row=next.hostPlantsDetailed.at(-1);
    assert.equal(row.recordId,f.row.record_id);assert.equal(row.observationType,'摂食未確認');
    assert.equal(row.lifeStage,'幼虫');assert.equal(row.plantPart,'');
    assert.equal(getPlantRecordRole(row),'collection');assert.equal(getFoodWebPlantRole(row,row.name),null);
    assert.deepEqual(getPublicHostPlantEvidenceNotes([row]),['幼虫を発見','この記録には摂食の記述はない（白水2006 p.255）']);
    assert.ok(getSourceLink(row.reference));
    assert.equal(old.hostPlants.length,5);
    assert.deepEqual(oldRoles.filter(r=>r[2]==='collection').map(r=>r[1]),['チガヤ']);
    assert.deepEqual(newRoles.filter(r=>r[2]==='collection').map(r=>r[1]),['チガヤ','ササガヤ']);
  }
  assert.equal(roleCount,22304);
  for(const locale of ['ja','en']){
    const targetNames=['ササガヤ'], normalizedTargets=new Set(targetNames.map(normalizePlantKey));
    const reverse=allInsects=>classifyPlantInsects(allInsects,{targetNames, normalizedTargets, locale,
      relationMembers:collectPlantRelationMembers({allInsects, normalizedTargets})})
      .map(item=>[item.id,item.hasHost,item.hasFlowerVisit,item.hasDeadLeaves,item.hasCollection,item.path]).sort((x,y)=>x[0].localeCompare(y[0]));
    const old=reverse(a), now=reverse(b);
    assert.deepEqual(old.map(x=>x.slice(0,5)),[
      ['species-1405',true,false,false,false],['species-20669',true,false,false,false],['species-20984',true,false,false,false],
    ]);
    assert.deepEqual(now.filter(x=>x[0]!==f.row.insect_id),old);
    const added=now.filter(x=>x[0]===f.row.insect_id);
    assert.equal(added.length,1);assert.deepEqual(added[0].slice(0,5),[f.row.insect_id,false,false,false,true]);
    assert.equal(decodeURIComponent(added[0][5]),(locale==='en'?'/en':'')+'/butterfly/ヒメウラナミジャノメ/');
  }
});
