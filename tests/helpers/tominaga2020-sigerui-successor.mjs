import {projectSource7PriorRaw} from "./source7-production-successor.mjs";
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const bytes=fs.readFileSync(new URL('../../data/source_audits/tominaga2020-sigerui-fruit-host-2026-12-24.json',import.meta.url));
assert.equal(createHash('sha256').update(bytes).digest('hex'),'a1b64d30b0e76a936e2f6a152853e9398e33669129de7ca5c3e1399204bc8f5d');
export const sigeruiFixture=JSON.parse(bytes);
export const sigeruiCurrent=Object.freeze({before:'ba3ecec789a89024d47b35b1d3908c5d16540125458c087d9ac40b3bc61d1ddd',after:'c94b37149dae2cfdfa25ef17b56fe5511f8ac4a1e752dadf2e348fbc24be64f0',count:22080});
export function projectSigeruiPriorCsv(raw){
 raw=projectSource7PriorRaw(raw,"hostplants.csv");
 const parsed=parseCsv(raw),found=toObjects(parsed).filter(row=>row.record_id===sigeruiFixture.insert.record_id);
 assert.equal(found.length,1);
 const {__recordIndex,...row}=found[0];assert.deepEqual(row,sigeruiFixture.insert);
 const rec=parsed.records[__recordIndex];const predecessor=raw.slice(0,rec.start)+raw.slice(rec.end);
 assert.equal(createHash('sha256').update(predecessor).digest('hex'),sigeruiCurrent.before);
 return predecessor;
}
