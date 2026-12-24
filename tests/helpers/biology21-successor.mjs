import {projectSugiSaurisPriorNotesCsv} from './sugi-sauris5-successor.mjs';
import {projectHagapteryx10PriorCsv} from './hagapteryx10-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const fixtureBytes=fs.readFileSync(new URL('../../data/source_audits/biology21-original-2026-12-24.json',import.meta.url));
assert.equal(sha(fixtureBytes),'eaf6de1661893d9a44c63c83acd51511631fe7c09378f962136110876bc6e1d2');
export const biology21Fixture=JSON.parse(fixtureBytes);
function projectMap(input, table){
 const out=new Map(input),f=biology21Fixture.tables[table];
 for(const v of f.changed){assert.deepEqual(out.get(v.after.record_id),v.after);assert.deepEqual(Object.keys(v.before).filter(k=>v.before[k]!==v.after[k]),v.changedFields);out.set(v.before.record_id,v.before)}
 for(const v of f.inserted){assert.deepEqual(out.get(v.record.record_id),v.record);out.delete(v.record.record_id)}
 return out;
}
function projectRaw(input,table){
 const raw=Buffer.isBuffer(input)?input:Buffer.from(input);const f=biology21Fixture.tables[table];assert.equal(sha(raw),f.after_sha256);
 let text=raw.toString('utf8');
 for(const v of f.changed){assert.equal(text.split(v.afterRaw).length,2);text=text.replace(v.afterRaw,v.beforeRaw)}
 for(const v of f.inserted){assert.equal(text.split(v.raw).length,2);text=text.replace(v.raw,'')}
 assert.equal(sha(text),f.before_sha256);return Buffer.from(text);
}
export const projectBiologyHostRaw=input=>projectRaw(projectHagapteryx10PriorCsv(input),'hostplants').toString('utf8');
export const projectBiologyNotesRaw=input=>projectRaw(projectSugiSaurisPriorNotesCsv(input),'general_notes');
export const projectBiologyHostMap=input=>projectMap(input,'hostplants');
export const projectBiologyNotesMap=input=>projectMap(input,'general_notes');
