import {projectSeventhHistoricRead} from './helpers/seventh-six-source-successor.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects,applyEdits} from '../scripts/lib/csvQuality.mjs';
import {buildHostPlantDataset,collectPlantPageNames} from '../scripts/lib/dataLiteBuilders.mjs';
import {sixthArchive as f,projectSixthPriorRaw,projectSixthPriorHostRows} from './helpers/sixth-archive-primary-successor.mjs';
const read=p=>projectSeventhHistoricRead(p,fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const sha=x=>createHash('sha256').update(x).digest('hex');
const records=x=>toObjects(parseCsv(x)).map(({__recordIndex,...r})=>r);
const ids=new Set(f.archived.map(a=>a.record_id));
test('23 false-source rows and one source-named family repair, reversible complete raw audit',()=>{
 const actual=read('normalized_data/hostplants.csv');assert.equal(actual,read('public/hostplants.csv'));assert.equal(sha(actual),f.after_sha256);
 const old=projectSixthPriorRaw(actual,{strict:true});assert.equal(sha(old),f.before_sha256);
 const a=records(old),b=records(actual),fix=f.family_fix;assert.equal(a.length,22154);assert.equal(b.length,22131);assert.equal(ids.size,23);
 assert.deepEqual(b,a.filter(x=>!ids.has(x.record_id)).map(x=>x.record_id===fix.record_id?fix.after:x));assert.deepEqual(projectSixthPriorHostRows(b),a);
 assert.deepEqual(a.find(x=>x.record_id===fix.record_id),fix.before);assert.deepEqual(b.find(x=>x.record_id===fix.record_id),fix.after);
 assert.deepEqual(fix.after,{...fix.before,plant_family:'アブラナ科'});assert.equal(fix.before.plant_family,'');
 assert.deepEqual(a.filter(x=>ids.has(x.record_id)),f.archived.map(x=>x.before));
 const canon=x=>JSON.stringify(x,Object.keys(x).sort());assert.equal(sha(canon(fix.before)),fix.before_sha256);assert.equal(sha(canon(fix.after)),fix.after_sha256);
 for(const z of f.archived){assert.equal(sha(canon(z.before)),z.before_sha256,z.record_id);assert.equal(z.before.reference,'日本産蛾類標準図鑑2');assert.equal(z.after,null);assert.equal(z.independent_exact_pair_outside,0);assert(!b.some(x=>x.record_id===z.record_id));}
 const targets=new Set(f.archived.map(x=>x.insect_id));assert.deepEqual(b.filter(x=>targets.has(x.insect_id)),f.retained);assert.equal(f.retained.length,6);
 assert.throws(()=>projectSixthPriorRaw(old,{strict:true}));assert.throws(()=>projectSixthPriorRaw(actual+'\n',{strict:true}));
 const parsed=parseCsv(actual),row=toObjects(parsed).find(x=>x.record_id===f.retained[0].record_id);
 assert.throws(()=>projectSixthPriorRaw(applyEdits(actual,parsed.records,[{recordIndex:row.__recordIndex,fieldIndex:parsed.header.indexOf('notes'),newValue:'tamper'}]),{strict:true}));
 for(const [p,h] of Object.entries(f.protected_sha256))assert.equal(sha(read(p)),h,p);
});
test('archive does not transfer to neighboring species; exact reverse links and retained plant family',()=>{
 const raw=read('normalized_data/hostplants.csv'),a=records(projectSixthPriorRaw(raw,{strict:true})),b=records(raw);
 const y=JSON.parse(read('normalized_data/ylist-lite.json')),p=records(read('normalized_data/plant_profiles.csv'));
 const norm=r=>({name:r.plant_name,family:r.plant_family,observationType:r.observation_type,plantPart:r.plant_part,lifeStage:r.life_stage,reference:r.reference,notes:r.notes});
 const ds=rows=>buildHostPlantDataset([...rows.reduce((m,r)=>{let x=m.get(r.insect_id);if(!x)m.set(r.insect_id,x={id:r.insect_id,name:r.insect_id,hostPlantsDetailed:[]});x.hostPlantsDetailed.push(norm(r));return m;},new Map()).values()],y,p);
 const x=ds(a),z=ds(b);assert.equal(x.plantDetails['アブラナ科野菜'].family,'アブラナ科');assert.equal(z.plantDetails['アブラナ科野菜'].family,'アブラナ科');assert.deepEqual(x.plantDetails,z.plantDetails);
 const byplant=new Map();
 for(const rec of f.archived){const v=rec.before,key=y.aliasToCanonical[v.plant_name]||v.plant_name,remove=byplant.get(key)||new Set();remove.add(v.insect_id);byplant.set(key,remove);}
 const differences=new Set([...Object.keys(x.hostPlantsMap),...Object.keys(z.hostPlantsMap)].filter(k=>JSON.stringify(x.hostPlantsMap[k])!==JSON.stringify(z.hostPlantsMap[k])));assert.deepEqual(differences,new Set(byplant.keys()));
 for(const k of differences){const prev=x.hostPlantsMap[k]||[],next=z.hostPlantsMap[k]||[],removed=byplant.get(k);assert.deepEqual(next,prev.filter(i=>!removed.has(i)),k);}
 assert.deepEqual(new Set(Object.keys(z.hostPlantsMap)),new Set(Object.keys(x.hostPlantsMap)));
 const priorPaths=new Set(collectPlantPageNames(x.hostPlantsMap,x.plantDetails)),afterPaths=new Set(collectPlantPageNames(z.hostPlantsMap,z.plantDetails));assert.deepEqual(priorPaths,afterPaths);
});
