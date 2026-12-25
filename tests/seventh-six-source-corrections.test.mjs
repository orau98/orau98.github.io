import {projectTwelfthPriorRaw} from './helpers/twelfth-taxonomy-successor.mjs';
import {projectEleventhPriorRaw} from './helpers/eleventh-author-parentheses-successor.mjs';
import {projectTenthPriorRaw} from './helpers/tenth-butterfly-note-successor.mjs';
import {projectEighthPriorRaw} from './helpers/eighth-nine-page-successor.mjs';
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {projectSeventhPriorRaw,seventh,shaSeventh} from './helpers/seventh-six-source-successor.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const rows=raw=>toObjects(parseCsv(raw)).map(({__recordIndex,...r})=>r);
const canon=r=>JSON.stringify(r,Object.keys(r).sort());
test('six source corrections match complete exact predecessor, protect independent rows and fail closed',()=>{
 const all={};
 for(const [name,f] of Object.entries(seventh.tables)){
  const current=read('normalized_data/'+name+'.csv');assert.equal(current,read('public/'+name+'.csv'));const raw=projectEighthPriorRaw(projectTenthPriorRaw(projectEleventhPriorRaw(projectTwelfthPriorRaw(current,name),name),name),name);
  assert.equal(shaSeventh(raw),f.after_sha256);
  const before=projectSeventhPriorRaw(raw,name,{strict:true});assert.equal(shaSeventh(before),f.before_sha256);
  const prior=rows(before),actual=rows(raw);const key=name==='insects'?'insect_id':'record_id';
  const map=new Map(f.changes.map(c=>[c.id,c]));assert.equal(map.size,f.changes.length);
  assert.equal(prior.length,f.before_count);assert.equal(actual.length,f.after_count);
  assert.deepEqual(actual,prior.flatMap(r=>map.has(r[key])?(map.get(r[key]).after?[map.get(r[key]).after]:[]):[r]));
  const a=new Map(actual.map(r=>[r[key],r])),b=new Map(prior.map(r=>[r[key],r]));all[name]=a;
  for(const c of f.changes){assert.deepEqual(b.get(c.id),c.before);assert.equal(shaSeventh(canon(c.before)),c.before_sha);
   if(c.after===null){assert(!a.has(c.id));continue;}
   assert.deepEqual(a.get(c.id),c.after);assert.equal(shaSeventh(canon(c.after)),c.after_sha);
   assert.deepEqual(Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]).sort(),[...c.changed_fields].sort());
   assert.throws(()=>projectSeventhPriorRaw(raw.replace(c.corrected_text,c.original_text),name,{strict:true}));
  }
  assert.throws(()=>projectSeventhPriorRaw(before,name,{strict:true}));assert.throws(()=>projectSeventhPriorRaw(raw+'\n',name,{strict:true}));
 }
 for(const p of seventh.protected){const {row_sha256,...r}=p;const got=r.record_id?all.hostplants.get(r.record_id):all.insects.get(r.insect_id);assert.deepEqual(got,r);assert.equal(shaSeventh(canon(got)),row_sha256);}
 assert.equal(all.insects.get('species-2166').other_names,'');assert.equal(all.insects.get('species-2166').alternative_name,'アカトドマツヒメハマキ');
 assert.equal(all.insects.get('species-0660').japanese_name,'トドマツメムシガ');
 assert.equal([...all.hostplants.values()].filter(r=>r.insect_id==='species-2166'&&r.plant_name==='トドマツ').length,1);
 assert.equal(all.hostplants.get('hostplant-003874').reference,'日本産蛾類標準図鑑2');
 assert.equal(all.general_notes.get('note-999108').content,'秋に出現し、平地では12月にも得られることがある。');
 assert.equal(all.general_notes.get('note-literature-20261201-068').page,'241–242');
});
