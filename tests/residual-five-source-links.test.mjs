import test from 'node:test';
import assert from 'node:assert/strict';
import {getSourceLink,getReferenceMetaList} from '../src/utils/sourceLinks.js';
import {getBibliographyEntry} from '../src/utils/bibliography.js';
const expected = {
  "中西ほか (2009) PDF pp.3・5": "https://www.pref.tokushima.lg.jp/file/attachment/430690.pdf#page=3",
  "Konishi (2016) p.156": "https://www.jstage.jst.go.jp/article/jjsystent/22/2/22_155/_pdf/-char/en#page=2",
  "高橋 (1992) p.291": "https://jppa.or.jp/archive/pdf/46_07.pdf#page=23",
  "杖田・妙楽・鈴木 (2014) 岐阜県農業技術センター研究報告14:16–21 pp.17–18 第2図": "https://www.g-agri.rd.pref.gifu.lg.jp/pdf/research/houkoku/h25r/14hou03.pdf#page=2",
  "鈴木邦雄・南雅之 (2018) p. 18": "https://coleoptera.sakura.ne.jp/SayabaneNS/sayabane%2830%29_10-21.pdf#page=9"
};
test('five exact scholarly references link to the original PDF page',()=>{
  for(const [reference,url]of Object.entries(expected)){
    assert.equal(getSourceLink(reference),url,reference);
    assert.equal(getReferenceMetaList(reference)[0].link,url,reference);
  }
  assert.equal(getBibliographyEntry('sayabane-30-kunio-2017').year,'2018');
  assert.equal(getSourceLink('富永智 (1998)'),null);
});
