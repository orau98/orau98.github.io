import {projectLonghornPage1Map,projectLonghornPage1Raw} from './longhorn-page-batch1-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const raw=fs.readFileSync(new URL('../../data/source_audits/cossus1628-ecology-original-2026-12-24.json',import.meta.url));
const sha=v=>createHash('sha256').update(v).digest('hex');
export const cossusEcoFixture=JSON.parse(raw);
const f=cossusEcoFixture;
export function projectCossusEcoMap(input){
 const out=projectLonghornPage1Map(input);assert.deepEqual(out.get(f.new_note.record_id),f.new_note);out.delete(f.new_note.record_id);return out;
}
export function projectCossusEcoRaw(input){
 const raw=projectLonghornPage1Raw(input);
 assert.equal(sha(raw),f.after_sha256);const s=raw.toString('utf8');assert.equal(s.split(f.new_raw).length,2);assert(s.endsWith(f.new_raw));
 const prior=s.slice(0,-f.new_raw.length);assert.equal(sha(prior),f.before_sha256);return Buffer.from(prior);
}
