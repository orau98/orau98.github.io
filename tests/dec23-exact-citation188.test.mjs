import {projectGeneralNote11PriorRow} from './helpers/general-note11-successor.mjs';
import {projectHostRole13Row} from './helpers/host-role13-successor.mjs';
import {projectJhj40Predecessor} from './helpers/jhj40-successor.mjs';
import {projectPages126Record} from './helpers/pages126-successor.mjs';
import { projectExactBiologyPredecessor } from '../scripts/lib/citationBiologyHistory.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getSourceLink,getReferenceMetaList} from '../src/utils/sourceLinks.js';
const bytes=fs.readFileSync(new URL('../data/source_audits/dec23-exact-citation188-2026-12-23.json',import.meta.url));
const {direct,rekeys,metadata}=JSON.parse(bytes);
const successorRaw=fs.readFileSync(new URL('../data/source_audits/dec23-page104-exact-2026-12-23.json',import.meta.url));
assert.equal(createHash('sha256').update(successorRaw).digest('hex'),'0eef2f7c7bddbb381bf2c9dc9a6d38109250b84a50a880f7d131705519207ab4');
const successor=new Map(JSON.parse(successorRaw).filter(x=>['sayabane-12-suzuki-minami-masuoka-2013-cleoporus','sayabane-17-suzuki-2015-basilepta'].includes(x.sourceKey)).map(x=>[x.after.record_id,x]));
assert.equal(successor.size,64);
function projectSayabanePages(r,d,getLink){
 const x=successor.get(d.after.record_id);
 if(!x)return r;
 assert.deepEqual({...x.after,reference:x.beforeReference},d.after,d.after.record_id+' predecessor');
 assert.deepEqual(r,x.after,d.after.record_id+' exact current page row');
 assert.equal(getLink(r.reference),x.url,d.after.record_id+' exact current page URL');
 return {...r,reference:x.beforeReference};
}
const read=name=>toObjects(parseCsv(fs.readFileSync(new URL(name,import.meta.url),'utf8'))).map(({__recordIndex,...r})=>r);
const split=s=>String(s||'').split(/[;；]/).map(x=>x.trim()).filter(Boolean);
// The immutable 188 fixture retains the historical p27-only URL. The complete
// original spans pp.26–27; only this exact sealed rekey may use its successor.
function expectedRekeyUrl(d){
 if(d.after.record_id!=='note-1005178')return d.url;
 assert.equal(d.table,'general_notes');
 assert.equal(d.after.reference,'sayabane-1-kurihara-fukutomi-2011-cupes');
 assert.equal(d.after.page,'26-27');
 assert.equal(d.url,'https://coleoptera.sakura.ne.jp/SayabaneNS/sayabaneNS(1)-27.pdf');
 return 'https://coleoptera.sakura.ne.jp/SayabaneNS/sayabaneNS(1)-26-27.pdf';
}
function check(rows,getLink=getSourceLink){
 const maps=Object.fromEntries(Object.entries(rows).map(([t,rs])=>[t,new Map(rs.map(r=>[r.record_id,t==='hostplants'?projectJhj40Predecessor(projectHostRole13Row(r)):projectGeneralNote11PriorRow(r)]))]));
 for(const [t,rs] of Object.entries(rows))assert.equal(maps[t].size,rs.length);
 for(const d of direct){const r=projectPages126Record(maps[d.table].get(d.row.record_id),getLink);assert.deepEqual(projectExactBiologyPredecessor(r),d.row,d.row.record_id);assert.ok(split(r.reference).includes(d.atom));assert.equal(getLink(d.atom),d.after,d.row.record_id);assert.ok(getReferenceMetaList(r.reference).some(x=>x.link===d.after));}
 for(const d of rekeys){const r=projectSayabanePages(maps[d.table].get(d.after.record_id),d,getLink);assert.deepEqual(projectExactBiologyPredecessor(r),d.after,d.after.record_id);assert.deepEqual({...d.before,reference:d.after.reference},d.after);const a=split(d.before.reference),b=split(d.after.reference);assert.equal(a.length,b.length);const added=b.filter(x=>!a.includes(x));assert.equal(added.length,1);const expectedUrl=expectedRekeyUrl(d);assert.equal(getLink(added[0]),expectedUrl,d.after.record_id);assert.ok(getReferenceMetaList(r.reference).some(x=>x.link===expectedUrl));}
}
function rows(){return Object.fromEntries(['hostplants','general_notes'].map(t=>[t,read('../normalized_data/'+t+'.csv')]));}
test('188 original-source fixes are sealed and reference-only per row',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'29b829255140eab6715c1976147206f4e820a9abcb25d59738b6621e273d0c5e');
 assert.equal(direct.length,54);assert.equal(rekeys.length,134);assert.equal(metadata.length,4);
 assert.equal(new Set(direct.map(r=>r.row.record_id+'\u0000'+r.atom)).size,54);
 assert.equal(new Set(rekeys.map(r=>r.after.record_id)).size,134);
 const r=rows();for(const [t,rs] of Object.entries(r))assert.deepEqual(rs,read('../public/'+t+'.csv'));check(r);
});
test('every single reference reversion and old direct URL is detected',()=>{
 const r=rows();const idx=Object.fromEntries(Object.entries(r).map(([t,rs])=>[t,new Map(rs.map((v,i)=>[v.record_id,i]))]));
 for(const d of rekeys){const i=idx[d.table].get(d.after.record_id),saved=r[d.table][i];r[d.table][i]=d.before;assert.throws(()=>check(r),undefined,d.after.record_id);if(successor.has(d.after.record_id)){r[d.table][i]=d.after;assert.throws(()=>check(r),undefined,d.after.record_id+' page rollback');}r[d.table][i]=saved;}
 for(const d of direct)assert.throws(()=>check(r,x=>x===d.atom?d.before:getSourceLink(x)),undefined,d.atom);
});

test('complete original supersedes only the historical Cupes p27 URL',()=>{
 const r=rows();const d=rekeys.find(x=>x.after.record_id==='note-1005178');
 assert.equal(expectedRekeyUrl(d),'https://coleoptera.sakura.ne.jp/SayabaneNS/sayabaneNS(1)-26-27.pdf');
 assert.notEqual(d.url,expectedRekeyUrl(d));
 assert.throws(()=>check(r,x=>x===d.after.reference?d.url:getSourceLink(x)),undefined,d.after.record_id);
 assert.throws(()=>check(r,x=>x===d.after.reference?null:getSourceLink(x)),undefined,d.after.record_id);
 const other=rekeys.find(x=>x.after.record_id==='note-1005179');
 assert.equal(expectedRekeyUrl(other),other.url);
});
