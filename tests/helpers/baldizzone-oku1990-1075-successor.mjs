import {projectJhj154MyricaPriorCsv} from './jhj154-myrica-successor.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const bytes=fs.readFileSync(new URL('../../data/source_audits/baldizzone-oku1990-1075-host-2026-12-24.json',import.meta.url));
assert.equal(createHash('sha256').update(bytes).digest('hex'),'27546da298286bbf47d42448946aad303190df390104e5e8594b394a6e461fdf');
export const oku1075Fixture=JSON.parse(bytes);
export function projectOku1075PriorCsv(raw){
 raw=projectJhj154MyricaPriorCsv(raw);
 const parsed=parseCsv(raw),found=toObjects(parsed).filter(row=>row.record_id===oku1075Fixture.insert.record_id);
 assert.equal(found.length,1);
 const {__recordIndex,...row}=found[0];assert.deepEqual(row,oku1075Fixture.insert);
 const rec=parsed.records[__recordIndex];const predecessor=raw.slice(0,rec.start)+raw.slice(rec.end);
 assert.equal(createHash('sha256').update(predecessor).digest('hex'),oku1075Fixture.before_host_csv_sha256);
 return predecessor;
}
