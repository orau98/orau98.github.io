import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import Papa from 'papaparse';
import {createHash} from 'node:crypto';
import {hhb,projectHHBPriorRaw,projectHHBPriorRows} from './helpers/eighteenth-hhb-successor.mjs';
import {projectMenippusPriorRaw} from './helpers/nineteenth-menippus-successor.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url));
const rows=raw=>{const p=Papa.parse(raw.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const canon=r=>JSON.stringify(r,Object.keys(r).sort());
test('HHB narrows 17 exact general host records; two unsupported citations archived with exact restoration',()=>{
 const current=read('normalized_data/hostplants.csv');assert.deepEqual(current,read('public/hostplants.csv'));const raw=projectMenippusPriorRaw(current,'hostplants');assert.equal(sha(raw),hhb.after_host_sha256);
 const prevRaw=projectHHBPriorRaw(raw,'hostplants',{strict:true}),prev=rows(prevRaw),curr=rows(raw);
 assert.equal(sha(prevRaw),hhb.base_host_sha256);assert.equal(prev.length,hhb.before_count);assert.equal(curr.length,hhb.after_count);
 assert.deepEqual(projectHHBPriorRows(curr,'hostplants'),prev);
 const c=new Map(hhb.changes.map(x=>[x.id,x]));assert.equal(c.size,19);assert.equal(hhb.changes.filter(x=>x.after).length,17);assert.equal(hhb.changes.filter(x=>!x.after).length,2);
 assert.deepEqual(curr,prev.filter(r=>!c.has(r.record_id)||c.get(r.record_id).after).map(r=>c.get(r.record_id)?.after??r));
 const m=new Map(curr.map(r=>[r.record_id,r]));assert.equal(m.size,curr.length);
 for(const f of hhb.changes){assert.equal(sha(canon(f.before)),f.before_sha);if(f.after){assert.equal(sha(canon(f.after)),f.after_sha);assert.deepEqual(m.get(f.id),f.after);assert.equal(f.after.observation_type,'文献');assert.equal(f.after.life_stage,'');assert.equal(f.after.plant_part,'');}else assert(!m.has(f.id));}
 assert.deepEqual(m.get(hhb.hold.record_id),hhb.hold.row);assert.equal(sha(canon(hhb.hold.row)),hhb.hold.sha);
 assert.throws(()=>projectHHBPriorRaw(Buffer.concat([raw,Buffer.from('\n')]),'hostplants',{strict:true}));
});
