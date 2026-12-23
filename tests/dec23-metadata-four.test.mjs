import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
const fixtureBytes=fs.readFileSync('data/source_audits/dec23-metadata-four-2026-12-23.json');
const fixture=JSON.parse(fixtureBytes);
const a=fs.readFileSync('src/utils/amazonAssociates.js','utf8'),b=fs.readFileSync('src/utils/bibliography.js','utf8'),s=fs.readFileSync('src/utils/bibliographySupplement.js','utf8'),l=fs.readFileSync('src/utils/sourceLinks.js','utf8');
const encoded=t=>'data:text/javascript;base64,'+Buffer.from(t).toString('base64');
const mod=async sup=>{const au=encoded(a),bu=encoded(b.replace('./bibliographySupplement.js',encoded(sup)).replace('./amazonAssociates.js',au));return import(encoded(l.replace('./amazonAssociates.js',au).replace('./bibliography.js',bu)))};
const replacements=[
 ['title: "日本新記録種ハリギリミドリヒメハマキの記録および幼生期の記載"','title: "日本新記録種ハリギリミドリヒメハマキ(新称)Rhopobota grypodes (Meyrick)(鱗翅目, ハマキガ科, ヒメハマキガ亜科)の記録および幼生期の記載"'],
 ['title: "ノコバフサヤガはカジカエデに固有（講演要旨）"','title: "ノコバフサヤガはカジカエデ1種に固有（講演要旨）"'],
 ['url: "https://dl.ndl.go.jp/pid/10650163"','url: "https://dl.ndl.go.jp/view/prepareDownload?contentNo=1&itemId=info%3Andljp%2Fpid%2F10650163"']
];
function predecessor(current){for(const [old,after] of replacements){assert.equal(current.split(after).length,2);assert.equal(current.split(old).length,1);current=current.replace(after,old);}return current;}
test('four original title and direct source metadata corrections, only sealed atoms changed',async()=>{
 assert.equal(createHash('sha256').update(fixtureBytes).digest('hex'),'7bea24df471673aed6fe31c733a2354abb72e74ffec9303cdb1471aecbad6636');
 const oldM=await mod(predecessor(s)),newM=await mod(s);
 const view=(m,r)=>[m.getSourceLink(r),m.getReferenceMeta(r),m.getCompactReferenceMeta(r)];
 const changes=[];
 for(const t of ['hostplants','general_notes']){
  const normalized=fs.readFileSync('normalized_data/'+t+'.csv');assert.deepEqual(normalized,fs.readFileSync('public/'+t+'.csv'));
  for(const r of toObjects(parseCsv(normalized.toString('utf8'))))for(const atom of String(r.reference||'').split(/[;；]/).map(x=>x.trim()).filter(Boolean)){
   const before=view(oldM,atom),after=view(newM,atom);if(JSON.stringify(before)!==JSON.stringify(after))changes.push({t,id:r.record_id,atom,before,after});
  }
 }
 assert.deepEqual(changes,fixture.changes);assert.equal(changes.length,4);
 assert.equal(changes.filter(x=>x.before[0]!==x.after[0]).length,2);
});
test('reverting any one source patch is not accepted',()=>{for(const [old,after] of replacements)assert.throws(()=>predecessor(s.replace(after,old)));});
