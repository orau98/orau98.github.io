import {projectPendingEightFile} from '../../scripts/lib/pendingEightHistory.mjs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=input=>createHash('sha256').update(input).digest('hex');
const path='src/utils/insectScientificName.js';
export const routeGuard={
 path,
 before_sha256:'82fe39cbabcc2f32d5317d683a9294951b1fb9a75c4b8570f1355e6d72d73d89',
 after_sha256:'c6257c74d341c4e76ba48a79d2e48772d30efcc78d925e06f68f442393efe22a',
 anchor:'const previousTaxonRoutes = {\n',
 added:`  // December 26 original-source corrections: verified former metadata URLs and a spelling-only route.
  'species-H350': { metaSlug: 'theopea-aureoviridis-chujo-1935' },
  'species-2789': { metaSlug: 'ortholepis-atratella' },
  'species-2796': { metaSlug: 'sciota-manifestella' },
  'species-21543': { names: ['シコウモミクチナガオオアブラムシ'] },
`,
};
// Only the byte-for-byte approved successor may be reversed for historical tests.
export function projectLater40PriorRoute(file,input,{strict=false}={}) {
 if(file!==path)return input;
 input=projectPendingEightFile(file,input);
 const h=sha(input);if(h!==routeGuard.after_sha256){if(strict)assert.equal(h,routeGuard.after_sha256,'entire later40 route history');return input;}
 const raw=input.toString('utf8'),needle=routeGuard.anchor+routeGuard.added;
 assert.equal(raw.split(needle).length,2);
 const out=raw.replace(needle,routeGuard.anchor);
 assert.equal(sha(out),routeGuard.before_sha256);
 return Buffer.isBuffer(input)?Buffer.from(out):out;
}
