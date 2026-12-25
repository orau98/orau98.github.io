import {projectARisoba4977ProtectedCsv} from './a-risoba4977-successor.mjs';
import {projectTeradaFigHostInput,projectTeradaFigBibInput} from './terada-2015-fig-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/mano-terada-2013-original4-2026-12-25.json',import.meta.url));assert.equal(sha(bytes),'e5aa07127b72f4e05345298139275cd4bf0f8ea63f6175ae469d723a0fde009d');
export const manoTeradaFixture=JSON.parse(bytes);
function project(input,kind){
 let raw=Buffer.isBuffer(input)?input.toString('utf8'):input;
 const f=manoTeradaFixture[kind];assert.equal(sha(raw),f.after_sha256);
 const rr=toObjects(parseCsv(raw)).map(({__recordIndex,...x})=>x),m=new Map(rr.map(z=>[z.record_id,z]));assert.equal(rr.length,m.size);assert.equal(rr.length,f.after_count);
 for(const z of f.additions){assert.deepEqual(m.get(z.after.record_id),z.after,z.after.record_id);assert.equal(raw.split(z.afterRaw).length,2);raw=raw.replace(z.afterRaw,'');}
 assert.equal(sha(raw),f.before_sha256);return raw;
}
export const projectManoTeradaPriorHostCsv=input=>project(projectTeradaFigHostInput(input),'host');
export const projectManoTeradaPriorNoteCsv=input=>project(input,'note');
export function projectManoTeradaPriorNoteMap(input){
 const out=new Map(input);
 for(const z of manoTeradaFixture.note.additions)if(out.has(z.after.record_id)){
  assert.deepEqual(out.get(z.after.record_id),z.after);out.delete(z.after.record_id);
 }
 return out;
}
export function projectManoTeradaProtectedCsv(path,raw){
 return path.endsWith('/hostplants.csv')?projectManoTeradaPriorHostCsv(raw):path.endsWith('/general_notes.csv')?projectManoTeradaPriorNoteCsv(raw):projectARisoba4977ProtectedCsv(path,raw);
}
export function projectManoTeradaPriorBib(input){
 let raw=projectTeradaFigBibInput(input);
 const f=manoTeradaFixture.bibliography;assert.equal(sha(raw),f.after_sha256);
 assert.equal(raw.split(f.afterRaw).length,2);raw=raw.replace(f.afterRaw,'');
 assert.equal(sha(raw),f.before_sha256);return raw;
}
