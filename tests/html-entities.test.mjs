import test from 'node:test';
import assert from 'node:assert/strict';

import { decodeHtmlEntities } from '../scripts/lib/htmlEntities.mjs';

test('5種類の文字参照を1段だけ元の文字へ戻す', () => {
  assert.equal(decodeHtmlEntities('&quot;A&quot; &amp; &lt;b&gt; D&#39;A D&apos;A'), `"A" & <b> D'A D'A`);
  // 本文に書かれた「&lt;」という文字は、タグの記号にしない
  assert.equal(decodeHtmlEntities('&amp;lt;b&amp;gt;'), '&lt;b&gt;');
  assert.equal(decodeHtmlEntities('&nbsp;&copy;'), '&nbsp;&copy;');
  assert.equal(decodeHtmlEntities(), '');
});
