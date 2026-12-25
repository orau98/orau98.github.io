import {projectManoTeradaPriorHostCsv} from './mano-terada2013-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/b-stdI-family36-archive4-original-2026-12-25.json',import.meta.url));assert.equal(sha(bytes),'3f153334cac81dad0ca2f691303a86676bed2635ab9a19f3ed9a6e3c35e6e335');
export const bStdIFamily36Fixture=JSON.parse(bytes);const f=bStdIFamily36Fixture;
export function projectBStdIFamily36PriorCsv(input){
 let raw=projectManoTeradaPriorHostCsv(input);assert.equal(sha(raw),f.after_sha256);
 const rr=toObjects(parseCsv(raw)).map(({__recordIndex,...x})=>x),by=new Map(rr.map(r=>[r.record_id,r]));assert.equal(rr.length,f.after_count);assert.equal(by.size,rr.length);
 for(const e of f.changes){assert.deepEqual(by.get(e.after.record_id),e.after);assert.equal(raw.split(e.afterRaw).length,2);raw=raw.replace(e.afterRaw,e.beforeRaw);}
 const lines=raw.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 for(const e of [...f.archive].sort((a,b)=>a.original_line_index-b.original_line_index)){assert.ok(!by.has(e.before.record_id));assert.ok(!raw.includes(e.beforeRaw));lines.splice(e.original_line_index,0,e.beforeRaw);}
 raw=lines.join('');assert.equal(sha(raw),f.before_sha256);return raw;
}
