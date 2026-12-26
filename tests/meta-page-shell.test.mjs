import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_ORIGIN } from '../scripts/lib/meta/config.mjs';
import * as en from '../scripts/lib/meta/en/pageShell.mjs';
import { escapeHtml, renderJsonLd } from '../scripts/lib/meta/html.mjs';
import { renderHubDocument } from '../scripts/lib/meta/ja/hubShell.mjs';
import * as ja from '../scripts/lib/meta/ja/pageShell.mjs';
import { buildBreadcrumbData, buildFaqPageData } from '../scripts/lib/meta/structuredData.mjs';

const readJsonLd = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .map(([, json]) => JSON.parse(json));

test('埋め込んだ値がHTMLの属性や script 要素を閉じない', () => {
  assert.equal(escapeHtml(`<a href="x">'&'</a>`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
  const data = { name: '</script><script>alert(1)</script>' };
  assert.ok(!renderJsonLd(data).includes('<'));
  assert.deepEqual(JSON.parse(renderJsonLd(data)), data);
});

test('パンくずは1から番号を振り、質問が無ければFAQの構造化データを作らない', () => {
  const breadcrumb = buildBreadcrumbData([
    { name: '昆虫植物図鑑', item: 'https://example.com/' },
    { name: '蛾', item: 'https://example.com/moth/' },
  ]);
  assert.deepEqual(breadcrumb.itemListElement.map(({ position, name }) => [position, name]), [[1, '昆虫植物図鑑'], [2, '蛾']]);
  assert.equal(buildFaqPageData([]), null);
  assert.deepEqual(buildFaqPageData([{ question: '何種？', answer: '3種' }]).mainEntity, [
    { '@type': 'Question', name: '何種？', acceptedAnswer: { '@type': 'Answer', text: '3種' } },
  ]);
});

test('写真の無いページの共有画像には、サイト共通の画像だと分かる説明を付ける', () => {
  const pages = [
    [ja, { pageUrl: `${BASE_ORIGIN}/moth/A/`, enAlternateHtml: '', entityData: {}, breadcrumbData: {} }, 'サイト共通画像'],
    [en, { englishPagePath: '/en/moth/A/', japanesePagePath: '', structuredData: [{}] }, 'Default image'],
  ];
  for (const [shell, fields, commonImageAlt] of pages) {
    const render = (photo) => shell.renderProfileHead({
      robotsContent: 'index, follow', title: 'A', description: 'B', keywords: 'C', ogDescription: 'D', ...fields, ...photo,
    });
    const withPhoto = render({ photoPath: '/images/a.webp', photoAlt: '"A"の写真' });
    assert.ok(withPhoto.includes(`<meta property="og:image" content="${BASE_ORIGIN}/images/a.webp">`));
    assert.ok(withPhoto.includes('<meta property="og:image:alt" content="&quot;A&quot;の写真">'));

    const withoutPhoto = render({ photoPath: '', photoAlt: '"A"の写真' });
    assert.ok(withoutPhoto.includes(`<meta property="og:image" content="${BASE_ORIGIN}/images/resized/insects/Cucullia_argentea.1024.jpg">`));
    assert.match(withoutPhoto, new RegExp(`<meta property="og:image:alt" content="[^"]*${commonImageAlt}`));
    assert.ok(!withoutPhoto.includes('の写真'));
  }
});

test('英語ページは、対応する日本語ページが無ければ自分を既定の言語にする', () => {
  const head = en.renderProfileHead({
    robotsContent: 'index, follow', title: 'A', description: 'B', keywords: 'C',
    englishPagePath: '/en/moth/A/', japanesePagePath: '/moth/存在しない種/', structuredData: [],
  });
  assert.deepEqual([...head.matchAll(/hreflang="([^"]+)" href="([^"]+)"/g)].map(([, lang, href]) => [lang, href]), [
    ['en', `${BASE_ORIGIN}/en/moth/A/`],
    ['x-default', `${BASE_ORIGIN}/en/moth/A/`],
  ]);
});

test('サイトのヘッダーのリンクは、行き先を渡したページにだけ出す', () => {
  for (const { renderSiteHeader } of [ja, en]) {
    assert.doesNotMatch(renderSiteHeader(), /meta-site-header-link/);
    assert.match(renderSiteHeader({ linkHref: '/?tab=insects&q=A', linkLabel: '検索' }), /<a href="\/\?tab=insects&amp;q=A" class="meta-site-header-link">検索<\/a>/);
  }
});

test('分割した一覧は前後のページを示し、構造化データの番号を前のページから続ける', () => {
  const page = {
    title: '蛾一覧 | 昆虫植物図鑑', heading: '蛾一覧', description: '説明', url: 'https://example.com/page-2.html',
    listItems: Array.from({ length: 101 }, (_, index) => ({ name: `種${index}`, href: `/moth/${index}/` })),
    summary: '概要', mainHtml: '      <ul></ul>',
  };
  const single = renderHubDocument(page);
  assert.doesNotMatch(single, /rel="(?:prev|next)"/);
  assert.equal(readJsonLd(single)[0].mainEntity.numberOfItems, 101);

  const paged = renderHubDocument({ ...page, prevUrl: 'https://example.com/index.html', totalCount: 701, startPosition: 600 });
  assert.match(paged, /<link rel="prev" href="https:\/\/example\.com\/index\.html">/);
  assert.doesNotMatch(paged, /rel="next"/);
  const [{ mainEntity }] = readJsonLd(paged);
  assert.equal(mainEntity.numberOfItems, 701);
  assert.deepEqual(mainEntity.itemListElement.map(({ position }) => position), Array.from({ length: 100 }, (_, index) => 601 + index));
  assert.deepEqual(mainEntity.itemListElement[0].item, { '@type': 'WebPage', name: '種0', url: `${BASE_ORIGIN}/moth/0/` });
});
