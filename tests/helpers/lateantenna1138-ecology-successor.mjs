import {projectCossusEcoMap,projectCossusEcoRaw} from './cossus1628-ecology-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const raw=fs.readFileSync(new URL('../../data/source_audits/lateantenna1138-ecology-original-2026-12-24.json',import.meta.url));
const sha=v=>createHash('sha256').update(v).digest('hex');
export const lateantennaEcoFixture=JSON.parse(raw);
const f=lateantennaEcoFixture;
export function projectLateantennaEcoMap(input){
 const out=projectCossusEcoMap(input);assert.deepEqual(out.get(f.new_note.record_id),f.new_note);out.delete(f.new_note.record_id);return out;
}
export function projectLateantennaEcoRaw(input){
 const raw=projectCossusEcoRaw(input);
 assert.equal(sha(raw),f.after_sha256);const s=raw.toString('utf8');assert.equal(s.split(f.new_raw).length,2);assert(s.endsWith(f.new_raw));
 const prior=s.slice(0,-f.new_raw.length);assert.equal(sha(prior),f.before_sha256);return Buffer.from(prior);
}
