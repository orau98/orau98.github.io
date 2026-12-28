import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {projectKanagawaPriorBib} from '../scripts/lib/kanagawaArchiveLinkHistory.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
test('exact archive link inverse preserves complete prior bibliography and rejects tamper',()=>{
 const live=readFileSync(new URL('../src/utils/bibliography.js',import.meta.url));
 assert.equal(sha(live),'8b1889de8af07dd83f1af9ab4865951d131ab7ec71139788dce18c47829dacba');
 const prior=projectKanagawaPriorBib(live,{strict:true});
 assert.equal(sha(prior),'a523af4777513d0e3c49c1a78382c946a7d54f4a981a05d552a488f02299a39b');
 assert.equal(projectKanagawaPriorBib(prior,{strict:true}),prior);
 assert.throws(()=>projectKanagawaPriorBib(Buffer.concat([live,Buffer.from(' ')]),{strict:true}),/Unexpected exact/);
});
