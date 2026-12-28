import test from 'node:test';
import assert from 'node:assert/strict';
import postcss from 'postcss';
import selectorParser from 'postcss-selector-parser';
import { createProfileMarkupCompactor } from '../scripts/lib/compactProfileMarkup.mjs';

test('shared class sets keep original selectors, cascade order and responsive/state conditions', () => {
  const source = String.raw`.long-name{display:flex}
.other-name{color:red}
@media(min-width:800px){.dark .group:hover>.hover\:tone:hover{color:blue}}
.long-name.other-name:not(.other-name){opacity:0}
.peer:checked~.long-name{opacity:1}`;
  const c = createProfileMarkupCompactor(source);
  const first = c.compact('<div class="dark group long-name hover:tone other-name custom-id"></div>');
  const second = c.compact('<div class="long-name other-name"></div>');
  assert.equal(first, '<div class="dark group custom-id fP0"></div>');
  assert.equal(second, '<div class="fP1"></div>');
  assert.equal(c.compact('<span class="other-name long-name"></span>'), '<span class="fP1"></span>');
  assert.equal(c.compact(first), first);
  const selectors = [];
  const css = c.stylesheet();
  postcss.parse(css).walkRules(rule => {
    selectorParser().astSync(rule.selector);
    selectors.push(rule.selector);
  });
  assert.deepEqual(selectors, [
    ':is(.long-name,.fP0,.fP1)', ':is(.other-name,.fP0,.fP1)',
    String.raw`.dark .group:hover>:is(.hover\:tone,.fP0):hover`,
    ':is(.long-name,.fP0,.fP1):is(.other-name,.fP0,.fP1):not(:is(.other-name,.fP0,.fP1))',
    '.peer:checked~:is(.long-name,.fP0,.fP1)',
  ]);
  assert.ok(css.includes('@media(min-width:800px)'));
  assert.equal(c.stylesheet(), css);
});

test('attribute selectors, scoped selectors and non-style markup keep their meaning', () => {
  const source = '.button-long{} .panel-long{} .scope-class{} [class*="KEEP" i]{} [class~="fP0"]{} @scope (.scope-class){.panel-long{color:blue}}';
  const c = createProfileMarkupCompactor(source);
  const html = '<div data-label=\' class="button-long panel-long"\' class="KEEP-inline button-long panel-long">ok</div>';
  assert.equal(c.compact(html), html);
  // The proposed output would introduce a [class~=fP0] match, so leave it intact.
  assert.equal(c.compact('<div class="button-long"></div>'), '<div class="button-long"></div>');
  const scoped = createProfileMarkupCompactor('.scope-class{} .panel-long{} @scope (.scope-class){.panel-long{color:red}}');
  assert.equal(scoped.compact('<article class="scope-class panel-long">x</article>'), '<article class="scope-class fP0">x</article>');
  assert.match(scoped.stylesheet(), /@scope \(\.scope-class\)/);
  const examples = '<!-- <b class="panel-long"> --><script>const s=\'<b class="panel-long">\';</script><textarea><b class="panel-long"></textarea>';
  assert.equal(scoped.compact(examples), examples);
});

test('escaped Tailwind arbitrary selectors round trip without rewriting attributes or text', () => {
  const css = String.raw`.\[\&\>\*\]\:shrink-0>*{flex-shrink:0}.named-long{color:blue}`;
  const c = createProfileMarkupCompactor(css);
  const result = c.compact('<a title=\'literal class="named-long"\' class="[&amp;&gt;*]:shrink-0 named-long" href="/x?id=2&amp;a=1">a &lt; b</a>');
  assert.equal(result, '<a title=\'literal class="named-long"\' class="fP0" href="/x?id=2&amp;a=1">a &lt; b</a>');
  assert.ok(c.stylesheet().includes(String.raw`:is(.\[\&\>\*\]\:shrink-0,.fP0)>*`));
});

test('short aliases reserve unknown classes and never reuse a selector from the source stylesheet', () => {
  const c = createProfileMarkupCompactor('.A{display:block}.very-long-token{opacity:0}', { shortNames: true });
  assert.equal(c.compact('<b class="very-long-token">'), '<b class="B">');
  assert.deepEqual(c.aliasesFor('very-long-token'), ['B']);
  assert.match(c.stylesheet(), /\.B\b/);
  assert.throws(() => c.compact('<b class="B">'), /Reserved profile class/);
  assert.throws(() => c.compact('<b class="ZZ">'), /Reserved profile class/);
  assert.equal(c.compact('<b class="A">'), '<b class="A">');
});
