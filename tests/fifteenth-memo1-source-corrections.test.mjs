import {projectJinboPriorRaw} from './helpers/sixteenth-jinbo-successor.mjs';
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import Papa from 'papaparse';
import {createHash} from 'node:crypto';
import {getReferenceMeta,getSourceLink} from '../src/utils/sourceLinks.js';
import {memo1,projectMemo1PriorRaw,projectMemo1PriorRows,projectMemo1PriorBib} from './helpers/fifteenth-memo1-successor.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url));
const rows=raw=>{const p=Papa.parse(raw.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const canon=r=>JSON.stringify(r,Object.keys(r).sort());
test('Memo 1 exact 5 host and 1 duplicate note corrections preserve every unrelated row and retain independent evidence',()=>{
 for(const [table,f] of Object.entries(memo1.tables)){
  const current=read('normalized_data/'+table+'.csv');assert.deepEqual(current,read('public/'+table+'.csv'));const raw=projectJinboPriorRaw(current,table,{strict:true});assert.equal(sha(raw),f.after_sha256);
  const prev=rows(projectMemo1PriorRaw(raw,table,{strict:true})),curr=rows(raw);assert.equal(prev.length,f.before_count);assert.equal(curr.length,f.after_count);
  const fixes=new Map(f.rows.map(c=>[c.id,c]));assert.deepEqual(curr,prev.flatMap(r=>fixes.has(r.record_id)?(fixes.get(r.record_id).after?[fixes.get(r.record_id).after]:[]):[r]));
  assert.deepEqual(projectMemo1PriorRows(curr,table),prev);
  const m=new Map(curr.map(r=>[r.record_id,r]));
  for(const c of f.rows){assert.equal(sha(canon(c.before)),c.before_sha);if(c.after){assert.equal(sha(canon(c.after)),c.after_sha);assert.deepEqual(m.get(c.id),c.after);assert.equal(getReferenceMeta(c.after.reference).key,'hamushi-notes-1 p. 3');assert.equal(getSourceLink(c.after.reference),memo1.evidence.source);}else assert(!m.has(c.id));}
  for(const r of memo1.retained.filter(x=>x.table===table))assert.deepEqual(m.get(r.row.record_id),r.row);
  assert.throws(()=>projectMemo1PriorRaw(Buffer.concat([raw,Buffer.from('\n')]),table,{strict:true}));
  if(table==='hostplants'){assert.equal(m.get('hostplant-007252').plant_name,'ヤナギ類');assert.equal(m.get('hostplant-007254').plant_part,'');assert.equal(m.get('hostplant-007249').plant_name,'マユミ');for(const id of ['hostplant-007280','hostplant-007281'])assert.equal(m.get(id).observation_type,'文献');}
  else assert.equal([...m.values()].filter(r=>r.insect_id==='species-H703'&&r.note_type==='出現時期'&&r.content==='5-8月').length,1);
 }
 const path='src/utils/bibliography.js',b=read(path);assert.equal(sha(projectMemo1PriorBib(path,b,{strict:true})),memo1.bibliography[path].before_sha256);
});
