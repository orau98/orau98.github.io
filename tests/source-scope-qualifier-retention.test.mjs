import test from 'node:test';
import assert from 'node:assert/strict';
import {buildInsectDetailNotes} from '../src/utils/insectDetailNotes.js';
const source='日本原色アブラムシ図鑑',page='386';
const scope='原典のクサギアブラムシ（Aphis clerodendri、種名で記載）の生態であり、当該亜種を個別に観察した記述ではない。';
const season='春から初夏に多く現れ、クサギの葉を顕著に巻縮させて下方へ巻く。';
const ecology='春の個体は大型、夏の個体は小型である。新葉の裏面に多く寄生する。コロニーは春に大きく夏は小さい。';
test('an explicit source taxon-scope qualifier must stay beside each independently rendered record',()=>{
 const insect={type:'aphid',generalNotes:[{recordId:'note-aphid-guide-a161-species-21225-ecology',type:'生態情報',content:scope+ecology,reference:source,page},{recordId:'note-aphid-guide-a161-species-21225-ecology-adult-season',type:'出現時期',content:scope+season,reference:source,page}]};
 const r=buildInsectDetailNotes(insect);
 assert.deepEqual(r.seasonRecords,[{content:scope+season,sources:[source+' p. '+page]}]);
 assert.deepEqual(r.ecologyNotes,[{content:scope+ecology,sources:[source+' p. '+page]}]);
});
test('ordinary duplicated season text remains deduplicated',()=>{
 const ordinary='成虫は4月に発生する。';
 const r=buildInsectDetailNotes({type:'aphid',generalNotes:[{type:'出現時期',content:ordinary,reference:source,page},{type:'生態情報',content:ordinary+'夜行性である。',reference:source,page}]});
 assert.equal(r.seasonRecords.length,1);
 assert.equal(r.ecologyNotes[0].content,'夜行性である。');
});
