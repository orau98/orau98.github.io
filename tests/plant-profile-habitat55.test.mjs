import {projectButterfly7HistoricRead} from './helpers/butterfly7-production-successor.mjs';
import {projectSigeruiPriorCsv} from './helpers/tominaga2020-sigerui-successor.mjs';
import {projectLonghornPage1Raw} from './helpers/longhorn-page-batch1-successor.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {restorePriorOriginalValues,applyOriginalSuccessors} from '../scripts/lib/plantOriginalSuccessors20261223.mjs';
import {projectHabitat55ToPriorCsv} from './helpers/plantNonblank97History.mjs';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const raw=read('../data/source_audits/plant-profile-habitat55-2026-12-24.json'),f=JSON.parse(raw);
test('55 direct original habitat records only, eight independently rejected original candidates remain intact',()=>{
 assert.equal(createHash('sha256').update(raw).digest('hex'),'f8e7bd9b162ddad2c3d63fe9d1f20e04234326fee8bf387f089368ec6df1fd85');
 assert.deepEqual(f.counts,{original57:57,supported_original:40,revision_original:9,retained:8,followup:6,changed:55});
 assert.equal(new Set([...f.changes,...f.holds].map(c=>c.id)).size,63);
 const current=read('../normalized_data/plant_profiles.csv'),rows=toObjects(parseCsv(current)).map(({__recordIndex,...row})=>row),by=new Map(rows.map(r=>[r.profile_id,r]));
 assert.equal(by.size,4884);
 for(const c of f.changes){
  assert.equal(Object.keys(c.after).length,18);assert.deepEqual(c.after,{...c.before,habitat:c.after.habitat});
  assert.notEqual(c.before.habitat,c.after.habitat);assert.deepEqual(by.get(c.id),c.after,c.id);
  assert.ok(c.evidence.images.length&&c.evidence.images.every(i=>/^[a-f0-9]{64}$/.test(i.sha256)));
  assert.equal(c.before.habitat,c.prior_b_before.habitat);
  const prev=restorePriorOriginalValues([c.after]);assert.equal(prev[0].habitat,c.before.habitat);
  for(const [k,v] of Object.entries(c.after).filter(([k])=>k!=='profile_id'))assert.throws(()=>restorePriorOriginalValues([{...c.after,[k]:v+'tamper'}]));
  // Previous audit may have touched this ID, but only a different column.
  for(const k of Object.keys(c.before).filter(k=>k!=='habitat'))assert.equal(c.before[k],c.after[k],k);
 }
 for(const c of f.holds){assert.equal(c.after,null);assert.deepEqual(by.get(c.id),c.before,c.id);assert.equal(c.evidence.decision[0],'retain current');}
 const prior=restorePriorOriginalValues(rows);applyOriginalSuccessors(prior);assert.deepEqual(prior,rows);
 const previous=projectHabitat55ToPriorCsv(current);
 assert.equal(createHash('sha256').update(previous).digest('hex'),f.preceding_plant_sha256);
 assert.throws(()=>projectHabitat55ToPriorCsv(previous));
 const currentVerifiedNonTargetSha256={"normalized_data/insects.csv":"da8d9032c407d44174142b745e00af53c3def7915d44eb6d391084cd6d233e44","public/insects.csv":"da8d9032c407d44174142b745e00af53c3def7915d44eb6d391084cd6d233e44","normalized_data/hostplants.csv":"ba3ecec789a89024d47b35b1d3908c5d16540125458c087d9ac40b3bc61d1ddd","public/hostplants.csv":"ba3ecec789a89024d47b35b1d3908c5d16540125458c087d9ac40b3bc61d1ddd","normalized_data/general_notes.csv":"243040b642d1a27620078dac1141398c34c57d5b9c07a4d1cb31c7cbab640025"};
 assert.deepEqual(Object.keys(currentVerifiedNonTargetSha256).sort(),Object.keys(f.other_csv_sha256).sort());
 for(const [p,sha] of Object.entries(currentVerifiedNonTargetSha256)){const raw=fs.readFileSync(new URL('../'+p,import.meta.url));assert.equal(createHash('sha256').update(p.endsWith('/general_notes.csv')?projectLonghornPage1Raw(raw):p.endsWith('/hostplants.csv')?projectSigeruiPriorCsv(raw.toString()):projectButterfly7HistoricRead(p,raw)).digest('hex'),sha,p);}
});
