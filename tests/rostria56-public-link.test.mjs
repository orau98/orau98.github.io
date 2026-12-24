import test from 'node:test';
import assert from 'node:assert/strict';
import {getSourceLink,getReferenceMetaList} from '../src/utils/sourceLinks.js';
const expected = {
  "吉富博之 (2014) 伊豆諸島のアブラムシ. Rostria 56, p. 9": "https://researchmap.jp/maruhananomi/misc/19993548/attachment_file.pdf#page=1",
  "吉富博之 (2014) 伊豆諸島のアブラムシ. Rostria 56, p. 9–10": "https://researchmap.jp/maruhananomi/misc/19993548/attachment_file.pdf#page=1",
  "吉富博之 (2014) 伊豆諸島のアブラムシ. Rostria 56, p. 10–11": "https://researchmap.jp/maruhananomi/misc/19993548/attachment_file.pdf#page=2",
  "吉富博之 (2014) 伊豆諸島のアブラムシ. Rostria 56, p. 11": "https://researchmap.jp/maruhananomi/misc/19993548/attachment_file.pdf#page=3",
  "吉富博之 (2014) 伊豆諸島のアブラムシ. Rostria 56, p. 12": "https://researchmap.jp/maruhananomi/misc/19993548/attachment_file.pdf#page=4",
  "吉富博之 (2014) 伊豆諸島のアブラムシ. Rostria 56, p. 13": "https://researchmap.jp/maruhananomi/misc/19993548/attachment_file.pdf#page=5",
  "吉富博之 (2014) 伊豆諸島のアブラムシ. Rostria 56, p. 14–15": "https://researchmap.jp/maruhananomi/misc/19993548/attachment_file.pdf#page=6"
};
test('Rostria 56 citations open the author public PDF at the printed page',()=>{
  for(const [reference,url] of Object.entries(expected)){
    assert.equal(getSourceLink(reference),url,reference);
    assert.equal(getReferenceMetaList(reference)[0].link,url,reference);
  }
  for(let p=9;p<=15;p++){
    assert.equal(getSourceLink('yoshitomi-2014-izu-aphids p. '+p),'https://researchmap.jp/maruhananomi/misc/19993548/attachment_file.pdf#page='+(p-8));
  }
  assert.equal(getSourceLink('yoshitomi-2015-izu-aphids p. 45'),'https://dl.ndl.go.jp/pid/13776884/1/23');
});
