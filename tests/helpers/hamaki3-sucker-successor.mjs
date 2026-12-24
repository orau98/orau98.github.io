import {projectSigeruiPriorCsv} from './tominaga2020-sigerui-successor.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects,applyEdits} from '../../scripts/lib/csvQuality.mjs';
const bytes=fs.readFileSync(new URL('../../data/source_audits/hamaki3-sucker-hostpart-2026-12-24.json',import.meta.url));
assert.equal(createHash('sha256').update(bytes).digest('hex'),'20e15f6034de855b723995e2707dec9ec8a70d0ddf9e901b224c5145ff2bc485');
export const suckerFixture=JSON.parse(bytes);
export function projectH30140Predecessor(row){
 if(row?.record_id!==suckerFixture.after.record_id)return row;
 const {__recordIndex,...actual}=row;
 assert.deepEqual(actual,suckerFixture.after);
 return __recordIndex===undefined?suckerFixture.before:{...suckerFixture.before,__recordIndex};
}
export function projectH30140PriorCsv(raw){
 raw=projectSigeruiPriorCsv(raw);
 const parsed=parseCsv(raw),matches=toObjects(parsed).filter(row=>row.record_id===suckerFixture.after.record_id);
 assert.equal(matches.length,1);const row=matches[0];const before=projectH30140Predecessor(row);
 const prior=applyEdits(raw,parsed.records,[{recordIndex:row.__recordIndex,fieldIndex:parsed.header.indexOf('plant_part'),newValue:before.plant_part}]);
 assert.equal(createHash('sha256').update(prior).digest('hex'),suckerFixture.before_host_csv_sha256);
 return prior;
}
