import {projectRankZero5ToPriorCsv} from './helpers/plantNonblank97History.mjs';
import {projectTaxonomy10PriorCsv} from './helpers/taxonomy10-successor.mjs';
import {projectCossusEcoRaw} from './helpers/cossus1628-ecology-successor.mjs';
import {projectOku1075PriorCsv} from './helpers/baldizzone-oku1990-1075-successor.mjs';
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import Papa from 'papaparse';
import {lateantennaEcoFixture as f,projectLateantennaEcoMap,projectLateantennaEcoRaw} from './helpers/lateantenna1138-ecology-successor.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const raw=p=>fs.readFileSync(new URL('../'+p,import.meta.url));
function rows(p){const r=Papa.parse(p.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(r.errors,[]);assert.equal(new Set(r.data.map(z=>z.record_id)).size,r.data.length);return r.data}
test('direct original p249 detrital ecology and stored bulb emergence, no live-host additions',()=>{
 const current=raw('normalized_data/general_notes.csv');assert.deepEqual(current,raw('public/general_notes.csv'));
 const arr=rows(projectCossusEcoRaw(current)),prior=rows(projectLateantennaEcoRaw(current));const map=new Map(rows(current).map(r=>[r.record_id,r]));assert.equal(arr.length,f.after_count);assert.equal(prior.length,f.before_count);
 assert.deepEqual(arr.filter(r=>r.insect_id==='species-1138'),[f.new_note]);assert.deepEqual(prior.filter(r=>r.insect_id==='species-1138'),[]);
 assert.deepEqual([...projectLateantennaEcoMap(map).values()],prior);
 for(const [path,h] of Object.entries(f.unchanged_sha256))assert.equal(sha(path==="normalized_data/plant_profiles.csv"?projectRankZero5ToPriorCsv(raw(path).toString("utf8")):path.endsWith("/hostplants.csv")?projectOku1075PriorCsv(raw(path).toString("utf8")):path.endsWith("/insects.csv")?projectTaxonomy10PriorCsv(raw(path)):raw(path)),h,path);
 assert.throws(()=>projectLateantennaEcoRaw(projectLateantennaEcoRaw(current)));
 for(const k of Object.keys(f.new_note)){const mutated=new Map(map);mutated.set(f.new_note.record_id,{...f.new_note,[k]:f.new_note[k]+'tamper'});assert.throws(()=>projectLateantennaEcoMap(mutated));}
});
