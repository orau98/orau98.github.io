import {projectLater40PriorRoute} from './twenty-third-route-history-successor.mjs';
import {projectSeventhPriorRaw} from './seventh-six-source-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const fixtureBytes=fs.readFileSync(new URL('../../data/source_audits/eleven-moth-nomenclature-2026-12-25.json',import.meta.url));
assert.equal(sha(fixtureBytes),'719600c661707c63c77fa8d94b1120be89b4a5aebe7ca9348687e7aa94be51b8');
export const elevenMothNomenclature=JSON.parse(fixtureBytes);
export function projectElevenMothNomenclaturePriorCsv(input) {
 const f=elevenMothNomenclature,raw=projectSeventhPriorRaw(input,'insects').toString('utf8');
 assert.equal(sha(raw),f.after_sha256,'entire current eleven-name insect CSV');
 assert.equal(f.changes.length,11);
 let out=raw;
 for(const z of f.changes){
  assert.equal(out.split(z.afterRaw).length,2,z.id);
  assert.equal(out.split(z.beforeRaw).length,1,z.id);
  out=out.replace(z.afterRaw,z.beforeRaw);
 }
 assert.equal(sha(out),f.before_sha256,'entire exact predecessor insect CSV');
 return Buffer.isBuffer(input)?Buffer.from(out):out;
}
export function projectElevenRouteHistoryPrior(path,input){
 const r=elevenMothNomenclature.route_history[path];if(!r)return input;
 input=projectLater40PriorRoute(path,input);
 const raw=Buffer.isBuffer(input)?input.toString('utf8'):input;
 assert.equal(sha(raw),r.after_sha256,'entire exact route-history successor');
 const needle=r.insertion_after+r.added_raw;
 assert.equal(raw.split(needle).length,2);
 const prior=raw.replace(needle,r.insertion_after);
 assert.equal(sha(prior),r.before_sha256,'entire exact route-history predecessor');
 return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
