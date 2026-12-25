import {projectTamaderaPriorRaw,projectTamaderaPriorNoteMap} from './tamadera2025-21795-successor.mjs';
import {projectB3PriorRaw,projectB3PriorHostRows} from './b-jhj3-production-successor.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/original-source7-production-2026-12-25.json',import.meta.url));
assert.equal(sha(bytes),'ba827ae42c137b8942af8f5d21e9fd74d6c534c1ddd7d583819b6d15078177d4');
const f=JSON.parse(bytes);
const expected=Object.freeze({
 'hostplants.csv': {before:'c94b37149dae2cfdfa25ef17b56fe5511f8ac4a1e752dadf2e348fbc24be64f0',after:'84e0e4f5ba5826881795587e8d5d41add7367228163a4d0883182e5803410207'},
 'general_notes.csv':{before:'c4b90bc7986494c5038449719f6c2f8eb6bb06dc556923066c48d1351c07f57a',after:'462a32b2ffdb90c83b520f2bc723a2ec35ac4803c4264ba800ced47803de121d'}
});
// Rewind only the exact appended records in historical tests; do not edit live data.
// Callers that replay older hypothetical states still apply their own earlier hashes.
export function projectSource7PriorRaw(input,name,{strict=false}={}){
 const raw=name==='hostplants.csv'?projectB3PriorRaw(input):projectTamaderaPriorRaw(input,'general_notes.csv'),hash=sha(raw),records=f.records[name],h=expected[name];
 assert.ok(records&&h,name);
 if(hash===h.before&&!strict)return raw;
 const parsed=parseCsv(raw),all=toObjects(parsed),ids=new Set(records.map(r=>r.record_id)),found=all.filter(r=>ids.has(r.record_id));
 if(!found.length&&!strict)return raw;
 assert.equal(hash,h.after,name+' entire current population');
 assert.deepEqual(found.map(({__recordIndex,...r})=>r),records);
 assert.equal(found.length,records.length);
 assert.deepEqual(all.slice(-records.length).map(x=>x.record_id),records.map(x=>x.record_id));
 const prior=raw.slice(0,parsed.records[found[0].__recordIndex].start);
 assert.equal(sha(prior),h.before,name+' whole predecessor');
 return prior;
}
export function projectSource7PriorMap(input){
 const m=projectTamaderaPriorNoteMap(input);for(const row of f.records['general_notes.csv'])if(m.has(row.record_id)){assert.deepEqual(m.get(row.record_id),row);m.delete(row.record_id);}
 return m;
}
export function projectSource7PriorHostRows(input){
 input=projectB3PriorHostRows(input);
 const byId=new Map(f.records['hostplants.csv'].map(r=>[r.record_id,r]));
 const matches=input.filter(r=>byId.has(r.record_id));assert.deepEqual(matches,f.records['hostplants.csv']);
 return input.filter(r=>!byId.has(r.record_id));
}
