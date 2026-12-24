import {projectTaxonomy10PriorCsv} from './taxonomy10-successor.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const digest=s=>createHash('sha256').update(s).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/lateantenna1138-original-2026-12-24.json',import.meta.url));
assert.equal(digest(bytes),'914e1d166d462bcf6598bc668a75c7f2358369b56c9c3cd99b001a8a85cc8e47');
const f=JSON.parse(bytes),c=f.changes[0];
export function projectLateantennaPriorCsv(raw){
 raw=projectTaxonomy10PriorCsv(raw);
 assert.equal(digest(raw),f.after_insect_sha256);
 const records=toObjects(parseCsv(raw)).filter(r=>r.insect_id===c.id).map(({__recordIndex,...r})=>r);
 assert.deepEqual(records,[c.after]);assert.equal(raw.split(c.afterRaw).length,2);
 const prior=raw.replace(c.afterRaw,c.beforeRaw);
 assert.equal(digest(prior),f.before_insect_sha256);return prior;
}
