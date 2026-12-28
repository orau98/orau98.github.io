import test from 'node:test';
import assert from 'node:assert/strict';
import {getSourceLink,getReferenceMetaList} from '../src/utils/sourceLinks.js';
const expected = {
  "日本産ハムシ科生態覚書 (6)": "https://drive.google.com/file/d/1MEtH7_TKIue3ZlE4wsr5GIBRnCUso_Y7/view",
  "神奈川虫報 (156): 日本産ハムシ科生態覚書 (1)": "https://drive.google.com/file/d/1e828AdpP00JBpAh6PRgIJ-GARsns2sea/view",
  "神奈川虫報 (157): 日本産ハムシ科生態覚書 (2)": "https://drive.google.com/file/d/1adj-t2WBb_2HaWcvay7Gi7xLvLUlGOyu/view",
  "日本産ハムシ科生態覚書 (8)": "https://drive.google.com/file/d/15E5qi-gbM3k0hHROwfNAjOgMrq5kwHAH/view",
  "日本産ハムシ科生態覚書 (5)": "https://drive.google.com/file/d/1spCNwXgiP5OYw-GBRZvVRWC-NCNGESOY/view",
  "日本産ハムシ科生態覚書 (4)": "https://drive.google.com/file/d/1X_SIRZWD7Yp9eXdgErxMt-n66GhPptVH/view"
};
test('Kanagawa archive citations open exact official issue PDF view',()=>{
  for(const [reference,url] of Object.entries(expected)){
    assert.equal(getSourceLink(reference),url,reference);
    assert.equal(getReferenceMetaList(reference)[0].link,url,reference);
  }
  assert.equal(getSourceLink('日本産ハムシ科生態覚書'),null);
});
