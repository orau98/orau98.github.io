import {projectRankZero5ToPriorCsv} from './helpers/plantNonblank97History.mjs';
import {projectTaxonomy10PriorCsv} from './helpers/taxonomy10-successor.mjs';
import {projectLonghornPage1Raw} from './helpers/longhorn-page-batch1-successor.mjs';
import {projectJhj154MyricaPriorCsv} from './helpers/jhj154-myrica-successor.mjs';
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import Papa from 'papaparse';
import {cossusEcoFixture as f,projectCossusEcoMap,projectCossusEcoRaw} from './helpers/cossus1628-ecology-successor.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const raw=p=>fs.readFileSync(new URL('../'+p,import.meta.url));
function rows(p){const r=Papa.parse(p.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(r.errors,[]);assert.equal(new Set(r.data.map(z=>z.record_id)).size,r.data.length);return r.data}
test('direct original p342 generic predation, no named prey or host additions',()=>{
 const current=raw('normalized_data/general_notes.csv');assert.deepEqual(current,raw('public/general_notes.csv'));
 const arr=rows(projectLonghornPage1Raw(current)),prior=rows(projectCossusEcoRaw(current));const map=new Map(rows(current).map(r=>[r.record_id,r]));assert.equal(arr.length,f.after_count);assert.equal(prior.length,f.before_count);
 assert.deepEqual(arr.filter(r=>r.insect_id==='species-1628'),[...f.before_notes,f.new_note]);assert.deepEqual(prior.filter(r=>r.insect_id==='species-1628'),f.before_notes);
 assert.deepEqual([...projectCossusEcoMap(map).values()],prior);
 for(const [path,h] of Object.entries(f.unchanged_sha256))assert.equal(sha(path==="normalized_data/plant_profiles.csv"?projectRankZero5ToPriorCsv(raw(path).toString("utf8")):path.endsWith("/hostplants.csv")?projectJhj154MyricaPriorCsv(raw(path).toString("utf8")):path.endsWith("/insects.csv")?projectTaxonomy10PriorCsv(raw(path)):raw(path)),h,path);
 assert.throws(()=>projectCossusEcoRaw(projectCossusEcoRaw(current)));
 for(const k of Object.keys(f.new_note)){const mutated=new Map(map);mutated.set(f.new_note.record_id,{...f.new_note,[k]:f.new_note[k]+'tamper'});assert.throws(()=>projectCossusEcoMap(mutated));}
});
