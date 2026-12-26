import { beforeAdultEcologyDisplay } from './helpers/adult-ecology-history.mjs';
import {projectSource7PriorRaw} from "./helpers/source7-production-successor.mjs";
import {projectPage60Raw} from './helpers/standard-moth-note-page60-successor.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Papa from 'papaparse';
import {projectText5Map,projectText5Raw} from './helpers/standard-moth-note-text5-successor.mjs';
const f=JSON.parse(fs.readFileSync(new URL('../data/source_audits/standard-moth-note-text5-original-2026-12-24.json',import.meta.url)));
const raw=fs.readFileSync(new URL('../normalized_data/general_notes.csv',import.meta.url));
const parse=b=>{const data=Papa.parse(b.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(data.errors,[]);return new Map(data.data.map(r=>[r.record_id,r]));};
test('original image verified five note bodies and exactly three original pages; mirror and entire predecessor exact',()=>{
 assert.deepEqual(raw,fs.readFileSync(new URL('../public/general_notes.csv',import.meta.url)));
 const live=parse(projectSource7PriorRaw(raw,'general_notes.csv')),asText5=parse(projectPage60Raw(raw)),prior=parse(projectText5Raw(raw));assert.equal(live.size,prior.size);assert.equal(asText5.size,prior.size);
 assert.deepEqual(projectText5Map(live),prior);assert.equal(f.rows.reduce((n,z)=>n+z.changedFields.length,0),8);
 for(const z of f.rows){assert.deepEqual(asText5.get(z.after.record_id),z.after);assert.deepEqual(prior.get(z.before.record_id),z.before);assert.match(z.sourceImageSHA256,/^[a-f0-9]{64}$/);assert.ok(z.basis);}
 for(const z of f.rows){const bad=new Map(live);bad.set(z.after.record_id,{...z.after,content:z.after.content+'。'});assert.throws(()=>projectText5Map(bad));}
});

import {projectInsectNotes} from '../src/utils/insectNoteRevisions.js';
import {createHash} from 'node:crypto';
test('preserve exact preexisting adult and larval split for note-999968 while adding original fungus and page',()=>{
 const x=f.rows.find(z=>z.before.record_id==='note-999968');
 const fields=['insect_id','note_type','content','reference','page','year'];
 const prior=beforeAdultEcologyDisplay(fs.readFileSync(new URL('../normalized_data/general_note_display_revisions.json',import.meta.url)));
 const expectedOld=[["species-0937", "生態情報", "成虫は5〜8月に出現し、幼虫は各種植物の枯れ枝や朽ち木の樹皮下に潜入して糞を糸でつづる。やや乾いた環境を好む。", "日本産蛾類標準図鑑3", "", ""], [["note-999968", "species-0937", "生態情報", "幼虫は各種植物の枯れ枝や朽ち木の樹皮下に潜入して糞を糸でつづる。やや乾いた環境を好む。", "日本産蛾類標準図鑑3", "", ""], ["note-999968-adult-season", "species-0937", "出現時期", "成虫は5〜8月に出現する。", "日本産蛾類標準図鑑3", "", ""]]];
 const expectedNew=[["species-0937", "生態情報", "成虫は5〜8月に出現し、幼虫は各種植物の菌に侵されている枯れ枝や朽ち木の樹皮下に潜入して糞を糸でつづる。やや乾いた環境を好む。", "日本産蛾類標準図鑑3", "216", ""], [["note-999968", "species-0937", "生態情報", "幼虫は各種植物の菌に侵されている枯れ枝や朽ち木の樹皮下に潜入して糞を糸でつづる。やや乾いた環境を好む。", "日本産蛾類標準図鑑3", "216", ""], ["note-999968-adult-season", "species-0937", "出現時期", "成虫は5〜8月に出現する。", "日本産蛾類標準図鑑3", "216", ""]]];
 assert.deepEqual(prior[x.before.record_id],expectedNew);
 prior[x.before.record_id]=expectedOld;
 assert.equal(createHash('sha256').update(JSON.stringify(prior,null,2)+'\n').digest('hex'),'e5fd1e0a8470cd37ff455e31737d1ad43d6cf857ae90e26c5cebcb74becd3f54');
 const rows=projectInsectNotes([x.after]);
 assert.deepEqual(rows,expectedNew[1].map(([record_id,...vals])=>({record_id,...Object.fromEntries(fields.map((k,i)=>[k,vals[i]]))})));
 assert.deepEqual(projectInsectNotes([{...x.after,page:'wrong'}]),[{...x.after,page:'wrong'}]);
 assert.equal(rows[0].page,'216');assert.match(rows[0].content,/菌に侵されている/);assert.equal(rows[1].note_type,'出現時期');assert.equal(rows[1].page,'216');
});

test('same source p260: exact two-row guard preserves the full adult season once and the larval ecology separately',()=>{
 const x=f.rows.find(z=>z.before.record_id==='note-999804');
 const rows=parse(raw);const a=rows.get('note-999255');
 assert.deepEqual(a,{record_id:'note-999255',insect_id:'species-1204',note_type:'出現時期',content:'5～6月と8月',reference:'日本産蛾類標準図鑑3',page:'260',year:''});
 const expected=[{...a,content:'年2回発生し、1化目は8月、2化目は翌年5〜6月に成虫になる。'},{...x.after,content:'アズマネザサ・ネザサの潜葉性。'}];
 assert.deepEqual(projectInsectNotes([a,x.after]),expected);
 for(const bad of [x.before,{...x.after,page:'259'},{...x.after,content:x.after.content+'改'}]) assert.deepEqual(projectInsectNotes([a,bad]),[a,bad]);
 assert.deepEqual(projectInsectNotes([x.after]),[x.after]);
});
