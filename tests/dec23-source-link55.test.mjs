import { beforeAdultEcologyRaw } from './helpers/adult-ecology-history.mjs';
import {projectJhj40Predecessor} from './helpers/jhj40-successor.mjs';
import {projectPages126Record} from './helpers/pages126-successor.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getSourceLink,getReferenceMetaList} from '../src/utils/sourceLinks.js';
const bytes=fs.readFileSync(new URL('../data/source_audits/dec23-source-link55-2026-12-23.json',import.meta.url));
const {direct}=JSON.parse(bytes);
const read=p=>toObjects(parseCsv(beforeAdultEcologyRaw(fs.readFileSync(new URL(p,import.meta.url),'utf8'), 'hostplants'))).map(({__recordIndex,...r})=>r);
const split=s=>String(s||'').split(/[;；]/).map(x=>x.trim()).filter(Boolean);
// Exact source-page successors; the original 55-entry ledger remains sealed.
const ohnoSuccessors=new Map([
  [
    "host-literature2-20261201-118",
    {
      "ref": "ohno-1981-nature-study p. 6",
      "url": "https://www.kahaku.go.jp/albums/abm.php?d=3090&f=abm00004643.pdf&n=ns-r-12_2.pdf#page=4"
    }
  ],
  [
    "host-literature2-20261201-119",
    {
      "ref": "ohno-1981-nature-study p. 16",
      "url": "https://www.kahaku.go.jp/albums/abm.php?d=3090&f=abm00004643.pdf&n=ns-r-12_2.pdf#page=14"
    }
  ],
  [
    "host-literature2-20261201-120",
    {
      "ref": "ohno-1981-nature-study p. 7",
      "url": "https://www.kahaku.go.jp/albums/abm.php?d=3090&f=abm00004643.pdf&n=ns-r-12_2.pdf#page=5"
    }
  ],
  [
    "host-literature2-20261201-121",
    {
      "ref": "ohno-1981-nature-study p. 7",
      "url": "https://www.kahaku.go.jp/albums/abm.php?d=3090&f=abm00004643.pdf&n=ns-r-12_2.pdf#page=5"
    }
  ],
  [
    "host-literature2-20261201-122",
    {
      "ref": "ohno-1981-nature-study p. 8",
      "url": "https://www.kahaku.go.jp/albums/abm.php?d=3090&f=abm00004643.pdf&n=ns-r-12_2.pdf#page=6"
    }
  ],
  [
    "host-literature2-20261201-123",
    {
      "ref": "ohno-1981-nature-study p. 8",
      "url": "https://www.kahaku.go.jp/albums/abm.php?d=3090&f=abm00004643.pdf&n=ns-r-12_2.pdf#page=6"
    }
  ],
  [
    "host-literature2-20261201-124",
    {
      "ref": "ohno-1981-nature-study p. 8",
      "url": "https://www.kahaku.go.jp/albums/abm.php?d=3090&f=abm00004643.pdf&n=ns-r-12_2.pdf#page=6"
    }
  ],
  [
    "host-literature2-20261201-125",
    {
      "ref": "ohno-1981-nature-study p. 8",
      "url": "https://www.kahaku.go.jp/albums/abm.php?d=3090&f=abm00004643.pdf&n=ns-r-12_2.pdf#page=6"
    }
  ],
  [
    "host-literature2-20261201-126",
    {
      "ref": "ohno-1981-nature-study p. 8",
      "url": "https://www.kahaku.go.jp/albums/abm.php?d=3090&f=abm00004643.pdf&n=ns-r-12_2.pdf#page=6"
    }
  ],
  [
    "host-literature2-20261201-127",
    {
      "ref": "ohno-1981-nature-study p. 8",
      "url": "https://www.kahaku.go.jp/albums/abm.php?d=3090&f=abm00004643.pdf&n=ns-r-12_2.pdf#page=6"
    }
  ],
  [
    "host-literature2-20261201-128",
    {
      "ref": "ohno-1981-nature-study p. 8",
      "url": "https://www.kahaku.go.jp/albums/abm.php?d=3090&f=abm00004643.pdf&n=ns-r-12_2.pdf#page=6"
    }
  ],
  [
    "host-literature2-20261201-129",
    {
      "ref": "ohno-1981-nature-study p. 8",
      "url": "https://www.kahaku.go.jp/albums/abm.php?d=3090&f=abm00004643.pdf&n=ns-r-12_2.pdf#page=6"
    }
  ],
  [
    "host-literature2-20261201-130",
    {
      "ref": "ohno-1981-nature-study p. 8",
      "url": "https://www.kahaku.go.jp/albums/abm.php?d=3090&f=abm00004643.pdf&n=ns-r-12_2.pdf#page=6"
    }
  ],
  [
    "host-literature2-20261201-131",
    {
      "ref": "ohno-1981-nature-study p. 8",
      "url": "https://www.kahaku.go.jp/albums/abm.php?d=3090&f=abm00004643.pdf&n=ns-r-12_2.pdf#page=6"
    }
  ],
  [
    "host-literature2-20261201-132",
    {
      "ref": "ohno-1981-nature-study p. 9",
      "url": "https://www.kahaku.go.jp/albums/abm.php?d=3090&f=abm00004643.pdf&n=ns-r-12_2.pdf#page=7"
    }
  ],
  [
    "host-literature2-20261201-133",
    {
      "ref": "ohno-1981-nature-study p. 9",
      "url": "https://www.kahaku.go.jp/albums/abm.php?d=3090&f=abm00004643.pdf&n=ns-r-12_2.pdf#page=7"
    }
  ],
  [
    "host-literature2-20261201-134",
    {
      "ref": "ohno-1981-nature-study p. 9",
      "url": "https://www.kahaku.go.jp/albums/abm.php?d=3090&f=abm00004643.pdf&n=ns-r-12_2.pdf#page=7"
    }
  ],
  [
    "host-literature2-20261201-135",
    {
      "ref": "ohno-1981-nature-study p. 9",
      "url": "https://www.kahaku.go.jp/albums/abm.php?d=3090&f=abm00004643.pdf&n=ns-r-12_2.pdf#page=7"
    }
  ],
  [
    "host-literature2-20261201-136",
    {
      "ref": "ohno-1981-nature-study p. 9",
      "url": "https://www.kahaku.go.jp/albums/abm.php?d=3090&f=abm00004643.pdf&n=ns-r-12_2.pdf#page=7"
    }
  ],
  [
    "host-literature2-20261201-137",
    {
      "ref": "ohno-1981-nature-study p. 9",
      "url": "https://www.kahaku.go.jp/albums/abm.php?d=3090&f=abm00004643.pdf&n=ns-r-12_2.pdf#page=7"
    }
  ],
  [
    "host-literature2-20261201-138",
    {
      "ref": "ohno-1981-nature-study p. 9",
      "url": "https://www.kahaku.go.jp/albums/abm.php?d=3090&f=abm00004643.pdf&n=ns-r-12_2.pdf#page=7"
    }
  ]
]);
assert.equal(ohnoSuccessors.size,21);
function check(d,row,link=getSourceLink){
 row=projectPages126Record(projectJhj40Predecessor(row),link);
 const s=ohnoSuccessors.get(d.row.record_id);
 if(s){
  assert.equal(d.atom,'ohno-1981-nature-study');
  assert.equal(d.row.reference,d.atom);
  assert.deepEqual(row,{...d.row,reference:s.ref},d.row.record_id+' exact source-page successor');
  assert.equal(link(s.ref),s.url,d.row.record_id+' direct original page');
  assert.ok(getReferenceMetaList(row.reference).some(x=>x.link===s.url),d.row.record_id);
  row={...row,reference:d.row.reference};
 }
 assert.deepEqual(row,d.row,d.row.record_id);
 assert.ok(split(row.reference).includes(d.atom),d.row.record_id);
 assert.equal(link(d.atom),d.after,d.row.record_id);
 assert.ok(getReferenceMetaList(row.reference).some(x=>x.link===d.after),d.row.record_id);
}
test('55 original source links, exact rows and mirrors',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'043f43539d950178b115cf691e695f85be921cf547fdfd6af7cad98ca56825d0');
 assert.equal(direct.length,55);assert.deepEqual(direct.filter(x=>ohnoSuccessors.has(x.row.record_id)).map(x=>x.row.record_id).sort(),[...ohnoSuccessors.keys()].sort());assert.equal(new Set(direct.map(x=>x.row.record_id)).size,55);
 const rows=read('../normalized_data/hostplants.csv'); assert.deepEqual(rows,read('../public/hostplants.csv'));
 const map=new Map(rows.map(r=>[r.record_id,r]));assert.equal(map.size,rows.length);
 for(const d of direct){assert.equal(d.table,'hostplants');const row=map.get(d.row.record_id);check(d,row);assert.throws(()=>check(d,row,a=>a===d.atom?d.before:getSourceLink(a)));assert.throws(()=>check(d,{...row,notes:row.notes+'altered'}));if(ohnoSuccessors.has(d.row.record_id)){assert.throws(()=>check(d,d.row));const s=ohnoSuccessors.get(d.row.record_id);assert.throws(()=>check(d,row,a=>a===s.ref?d.after:getSourceLink(a)));}}
});
