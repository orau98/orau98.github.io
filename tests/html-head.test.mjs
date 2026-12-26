import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getAlternateLinks,
  getJsonLdBlocks,
  getJsonLdCount,
  getLinkHref,
  getMetaContent,
  getMetaHttpEquivContent,
  getTitle,
  parseAttributes,
} from '../scripts/lib/htmlHead.mjs';

test('属性の順番・引用符の種類・大文字小文字が違っても読める', () => {
  for (const tag of [
    '<meta name="robots" content="index, follow">',
    "<META content='index, follow' NAME='robots'/>",
    '<meta\n  content = "index, follow"\n  name = "robots" >',
  ]) assert.equal(getMetaContent(tag, 'name', 'robots'), 'index, follow', tag);
  assert.equal(getLinkHref('<link href="/a/" rel="Canonical">', 'canonical'), '/a/');
});

test('引用符の中にある別の引用符で値を切らず、文字参照は元の文字に戻す', () => {
  assert.deepEqual(parseAttributes(`<a title="D'Anthoine" data-x='"A"' href="/?a=1&amp;b=&#x3042;&#12356;&#39;">`), {
    title: "D'Anthoine", 'data-x': '"A"', href: "/?a=1&b=あい'",
  });
  // &amp; は最後に戻すので、二重には戻らない
  assert.equal(parseAttributes('<a title="&amp;lt;">').title, '&lt;');
});

test('無いタグは空文字か空の配列にする', () => {
  const html = '<html><head></head><body>本文</body></html>';
  assert.equal(getTitle(html), '');
  assert.equal(getMetaContent(html, 'name', 'description'), '');
  assert.equal(getLinkHref(html, 'canonical'), '');
  assert.equal(getMetaHttpEquivContent(html, 'refresh'), '');
  assert.deepEqual(getAlternateLinks(html), []);
  assert.deepEqual(getJsonLdBlocks(html), []);
  assert.equal(getJsonLdCount(html), 0);
});

test('hreflang のリンクだけを代替ページとして読む', () => {
  const html = '<link rel="alternate" hreflang="EN" href="/en/"><link rel="alternate" type="application/rss+xml" href="/feed.xml">'
    + '<link rel="canonical" hreflang="ja" href="/">';
  assert.deepEqual(getAlternateLinks(html), [{ hreflang: 'en', href: '/en/' }]);
});

test('構造化データは、空のものも数に入れるが中身としては返さない', () => {
  const html = `<script type="application/ld+json"> {"a":1} </script><script type='application/ld+json'></script><script>1</script>`;
  assert.equal(getJsonLdCount(html), 2);
  assert.deepEqual(getJsonLdBlocks(html), ['{"a":1}']);
});
