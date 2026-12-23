import test from 'node:test';
import assert from 'node:assert/strict';
import {getSourceLink,getReferenceMetaList} from '../src/utils/sourceLinks.js';
const expected = {
  "吉富博之 (2013) 伊豆諸島のアブラムシ相（予報）. Mikurensis 2, p. 53": "https://mikura-isle.com/pdf/mikurensis2013/51-58.pdf#page=3",
  "吉富博之 (2013) 伊豆諸島のアブラムシ相（予報）. Mikurensis 2, p. 54": "https://mikura-isle.com/pdf/mikurensis2013/51-58.pdf#page=4",
  "吉富博之 (2013) 伊豆諸島のアブラムシ相（予報）. Mikurensis 2, p. 55": "https://mikura-isle.com/pdf/mikurensis2013/51-58.pdf#page=5",
  "吉富博之 (2013) 伊豆諸島のアブラムシ相（予報）. Mikurensis 2, p. 56": "https://mikura-isle.com/pdf/mikurensis2013/51-58.pdf#page=6",
  "吉富博之 (2013) 伊豆諸島のアブラムシ相（予報）. Mikurensis 2, p. 57": "https://mikura-isle.com/pdf/mikurensis2013/51-58.pdf#page=7",
  "Terada (2012) doi:10.18984/lepid.63.1_47": "https://doi.org/10.18984/lepid.63.1_47",
  "Arita & Gorbunov (1995) doi:10.18984/lepid.46.3_137": "https://doi.org/10.18984/lepid.46.3_137",
  "Yamazaki & Sugiura (2008) doi:10.1303/aez.2008.191": "https://doi.org/10.1303/aez.2008.191",
  "Arita et al. (1997) doi:10.18984/lepid.48.4_199": "https://doi.org/10.18984/lepid.48.4_199",
  "Yamazaki & Sugiura (2003) doi:10.18984/lepid.54.3_143": "https://doi.org/10.18984/lepid.54.3_143",
  "松本嘉幸 (2001) 自然教育園のアブラムシ類. 自然教育園報告33号 p. 332": "https://www.kahaku.go.jp/albums/abm.php?d=3069&f=abm00004497.pdf&n=ns-r-33_28.pdf#page=2",
  "松本嘉幸 (2001) 自然教育園のアブラムシ類. 自然教育園報告33号 p. 333": "https://www.kahaku.go.jp/albums/abm.php?d=3069&f=abm00004497.pdf&n=ns-r-33_28.pdf#page=3"
};
test('each direct scholarly source resolves to the exact publisher URL',()=>{
  for(const [reference,url] of Object.entries(expected)){
    assert.equal(getSourceLink(reference),url,reference);
    assert.equal(getReferenceMetaList(reference)[0].link,url,reference);
  }
});
test('ambiguous sources remain unresolved and no arbitrary DOI fallback',()=>{
  assert.equal(getSourceLink('日本産ハムシ科生態覚書'),null);
  assert.equal(getSourceLink('Unknown author (2012) doi:10.18984/lepid.63.1_47'),null);
});
