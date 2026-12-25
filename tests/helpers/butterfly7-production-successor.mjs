import {projectSeventhHistoricRead,projectSeventhPriorRaw} from './seventh-six-source-successor.mjs';
import {projectElevenMothNomenclaturePriorCsv,elevenMothNomenclature} from './eleven-moth-nomenclature-successor.mjs';
import {projectTamaderaHistoricRead} from './tamadera2025-21795-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/butterfly7-production-2026-12-25.json',import.meta.url));
assert.equal(sha(bytes),'e4e21031ecd32d737cd3cbb079832dcd7ac35d555b82dda9c010fc6c614e389b');
export const butterfly7=JSON.parse(bytes);
// Reverse only the exact, independently verified seven-row suffix for historic regression tests.
export function projectButterfly7PriorCsv(input){
 const f=butterfly7,raw=projectSeventhPriorRaw(input,'insects').toString('utf8');
 assert.equal(sha(raw),f.after_sha256,'entire current insect CSV');
 assert.equal(f.changes.length,7);
 assert.equal(f.added_suffix,f.changes.map(z=>z.afterRaw).join(''));
 assert(raw.endsWith(f.added_suffix));
 for(const z of f.changes)assert.equal(raw.split(z.afterRaw).length,2);
 const out=raw.slice(0,-f.added_suffix.length);
 assert.equal(sha(out),f.before_sha256,'entire exact predecessor insect CSV');
 return out;
}
export function projectButterfly7HistoricRead(path,input){
 input=projectSeventhHistoricRead(path,input);
 if(!/(^|\/)insects\.csv$/.test(path))return projectTamaderaHistoricRead(path,input);
 let raw=Buffer.isBuffer(input)?input.toString('utf8'):input;
 if(sha(raw)===elevenMothNomenclature.after_sha256)raw=projectElevenMothNomenclaturePriorCsv(raw);
 const out=sha(raw)===butterfly7.before_sha256?raw:projectButterfly7PriorCsv(raw);
 return Buffer.isBuffer(input)?Buffer.from(out):out;
}
